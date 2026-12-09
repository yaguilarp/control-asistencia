/* Migración de asistencias históricas (GRUPO2_/3_/4_.xlsx) a la base de datos.
 * Uso:  node scripts/migrar-asistencias.cjs          (simulación)
 *       node scripts/migrar-asistencias.cjs --ejecutar
 */
const path = require("path");
const fs = require("fs");
const XLSX = require("xlsx");

const raiz = path.join(__dirname, "..");
const env = Object.fromEntries(
  fs.readFileSync(path.join(raiz, ".env.local"), "utf8")
    .split("\n").filter(l => /^[A-Z_]+=/.test(l))
    .map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const URL_DB = env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const EJECUTAR = process.argv.includes("--ejecutar");
// --archivos "GRUPO2.xlsx:1,GRUPO3.xlsx:2,GRUPO4.xlsx:3" para indicar los archivos
const argArchivos = (process.argv.find(a => a.startsWith("--archivos=")) || "").split("=")[1];
const ARCHIVOS = argArchivos
  ? argArchivos.split(",").map(p => { const [archivo, grupoId] = p.split(":"); return { archivo, grupoId: Number(grupoId) }; })
  : [
      { archivo: "GRUPO2_.xlsx", grupoId: 1 },
      { archivo: "GRUPO3_.xlsx", grupoId: 2 },
      { archivo: "GRUPO4_.xlsx", grupoId: 3 },
    ];
const HORA_INICIO = "12:00:00+00:00"; // 08:00 Bolivia (America/La_Paz)

async function api(ruta, metodo, cuerpo, prefer) {
  const res = await fetch(`${URL_DB}${ruta}`, {
    method: metodo,
    headers: {
      apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const texto = await res.text();
  if (!res.ok) throw new Error(`${metodo} ${ruta} → ${res.status}: ${texto.slice(0, 300)}`);
  return texto ? JSON.parse(texto) : null;
}

const fechaDeSerial = serial => new Date(Date.UTC(1899, 11, 30) + serial * 86400000).toISOString().slice(0, 10);

(async () => {
  const estudiantes = await api("/rest/v1/estudiante?select=id,cedula&activo=eq.true", "GET");
  const porCI = new Map(estudiantes.map(e => [String(e.cedula), e.id]));
  const grupos = await api("/rest/v1/grupo?select=id,nombre", "GET");
  const nombreGrupo = new Map(grupos.map(g => [g.id, g.nombre]));

  const resumen = [];
  for (const { archivo, grupoId } of ARCHIVOS) {
    const wb = XLSX.readFile(path.join("D:/YAP", archivo));
    const nombreHoja = wb.SheetNames.find(n => n.startsWith("ASISTENCIA")) || wb.SheetNames[0];
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombreHoja], { header: 1, defval: "" });

    // Columnas de fecha: fila índice 3 con seriales numéricos
    const columnas = [];
    (filas[3] || []).forEach((v, col) => {
      if (typeof v === "number" && v > 40000) columnas.push({ col, fecha: fechaDeSerial(v) });
    });

    const estudiantesRows = filas.slice(5).filter(r => r[1] !== "" && r[1] != null);
    const diasConMarcas = new Set();
    let marcasP = 0, marcasF = 0, noEncontrados = new Set(), filasIgnoradas = 0;

    // Deduplicado: un mismo estudiante puede aparecer dos veces para la misma fecha
    const asistenciasPorClave = new Map();
    for (const fila of estudiantesRows) {
      const ci = String(fila[1]).trim();
      const estudianteId = porCI.get(ci);
      if (!estudianteId) { noEncontrados.add(ci); filasIgnoradas++; continue; }
      for (const { col, fecha } of columnas) {
        const valor = String(fila[col] ?? "").trim().toUpperCase();
        if (valor !== "P" && valor !== "F") continue; // vacío = día aún no transcurrido
        diasConMarcas.add(fecha);
        if (valor === "P") marcasP++; else marcasF++;
        const clave = `${fecha}:${estudianteId}`;
        const previa = asistenciasPorClave.get(clave);
        // Si aparece duplicado con valores distintos, prevalece el Presente
        asistenciasPorClave.set(clave, { ci, estudianteId, fecha, presente: previa ? previa.presente || valor === "P" : valor === "P" });
      }
    }
    const asistencias = [...asistenciasPorClave.values()];

    resumen.push({
      archivo, grupoId, grupo: nombreGrupo.get(grupoId),
      columnasFecha: columnas.length, diasConMarcas: diasConMarcas.size,
      estudiantes: estudiantesRows.length - filasIgnoradas,
      noEncontrados: [...noEncontrados], filasIgnoradas,
      presentes: marcasP, faltas: marcasF, asistencias,
    });
  }

  // Resumen
  let totalSesiones = 0, totalP = 0, totalF = 0;
  for (const r of resumen) {
    totalSesiones += r.diasConMarcas; totalP += r.presentes; totalF += r.faltas;
    console.log(`\n${r.archivo} → ${r.grupo} (id ${r.grupoId})`);
    console.log(`  columnas de fecha: ${r.columnasFecha} · días con marcas: ${r.diasConMarcas} (sesiones a crear)`);
    console.log(`  estudiantes: ${r.estudiantes} · no encontrados: ${r.noEncontrados.length ? r.noEncontrados.join(", ") : "ninguno"}`);
    console.log(`  marcas: ${r.presentes} P (Presente) · ${r.faltas} F (Ausente)`);
  }
  console.log(`\nTOTAL: ${totalSesiones} sesiones nuevas · ${totalP} presentes · ${totalF} ausentes`);
  console.log(EJECUTAR ? "» MODO EJECUCIÓN: escribiendo en la base…" : "» MODO SIMULACIÓN (usa --ejecutar para escribir)");

  if (!EJECUTAR) return;

  for (const r of resumen) {
    // Numeración de sesiones del grupo (continúa de las existentes)
    const existentes = await api(`/rest/v1/sesion_clase?select=numero,codigo&grupo_id=eq.${r.grupoId}`, "GET");
    let numero = existentes.reduce((max, s) => Math.max(max, s.numero || 0), 0);
    const codigos = new Set(existentes.map(s => s.codigo));
    const todosCodigos = await api("/rest/v1/sesion_clase?select=codigo", "GET");
    for (const c of todosCodigos) codigos.add(c.codigo);

    // Sesiones ya existentes del grupo: reutilizar por fecha de inicio
    // (migraciones previas y cualquier sesión del grupo para esa fecha)
    const todas = await api(`/rest/v1/sesion_clase?select=id,inicio,codigo,estado&grupo_id=eq.${r.grupoId}&order=inicio`, "GET");
    const sesionPorFecha = new Map();
    const porCerrar = [];
    for (const s of todas) {
      const fecha = s.inicio.slice(0, 10);
      if (!sesionPorFecha.has(fecha)) {
        sesionPorFecha.set(fecha, s.id);
        if (s.estado !== "Cerrada") porCerrar.push(s);
      }
    }

    // Fechas ordenadas; una sesión por fecha con marcas
    const fechas = [...new Set(r.asistencias.map(a => a.fecha))].sort();
    for (const fecha of fechas) {
      if (sesionPorFecha.has(fecha)) continue; // ya existe una sesión para esa fecha
      numero += 1;
      let codigo = `MIG${r.grupoId}-${numero}`;
      let n = numero;
      while (codigos.has(codigo)) { n += 1; codigo = `MIG${r.grupoId}-${n}`; }
      codigos.add(codigo);
      const inicio = `${fecha}T${HORA_INICIO}`;
      const cierre = new Date(new Date(inicio).getTime() + 90 * 60000).toISOString();
      const creada = await api("/rest/v1/sesion_clase", "POST", {
        grupo_id: r.grupoId, numero, codigo,
        tema: `Clase ${fecha.slice(8, 10)}/${fecha.slice(5, 7)} (importada)`,
        inicio, cierre_previsto: cierre, estado: "Cerrada", cerrada_at: cierre,
      }, "return=representation");
      sesionPorFecha.set(fecha, creada[0].id);
    }
    // Las fechas con asistencia registrada deben quedar cerradas
    for (const s of porCerrar) {
      const fecha = s.inicio.slice(0, 10);
      if (fechas.includes(fecha)) {
        const cierre = new Date(new Date(`${fecha}T${HORA_INICIO}`).getTime() + 90 * 60000).toISOString();
        await api(`/rest/v1/sesion_clase?id=eq.${s.id}`, "PATCH", { estado: "Cerrada", cerrada_at: cierre });
        console.log(`  · sesión ${s.codigo} (${fecha}) pasó a Cerrada por tener asistencia importada`);
      }
    }

    // Asistencias en lotes (upsert: reanudable sin duplicar)
    const filas = r.asistencias.map(a => ({
      sesion_id: sesionPorFecha.get(a.fecha), estudiante_id: a.estudianteId,
      fecha_registro: `${a.fecha}T${HORA_INICIO}`, estado: a.presente ? "Presente" : "Ausente",
      metodo_registro: "Importado",
    })).filter(f => f.sesion_id);
    for (let i = 0; i < filas.length; i += 400) {
      await api("/rest/v1/asistencia?on_conflict=sesion_id,estudiante_id", "POST", filas.slice(i, i + 400), "resolution=merge-duplicates,return=minimal");
    }
    console.log(`✔ ${r.grupo}: ${fechas.length} sesiones, ${filas.length} asistencias (upsert)`);
  }
  console.log("» Migración completa");
})().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
