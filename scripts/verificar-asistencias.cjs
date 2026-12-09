/* Verificación: compara celda por celda los Excel (P/F) contra la base. */
const path = require("path");
const fs = require("fs");
const XLSX = require("xlsx");

const raiz = path.join(__dirname, "..");
const env = Object.fromEntries(
  fs.readFileSync(path.join(raiz, ".env.local"), "utf8")
    .split("\n").filter(l => /^[A-Z_]+=/.test(l))
    .map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

const ARCHIVOS = process.argv[2]
  ? process.argv[2].split(",").map(p => { const [archivo, grupoId] = p.split(":"); return { archivo, grupoId: Number(grupoId) }; })
  : [{ archivo: "GRUPO2.xlsx", grupoId: 1 }, { archivo: "GRUPO3.xlsx", grupoId: 2 }, { archivo: "GRUPO4.xlsx", grupoId: 3 }];

(async () => {
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const get = r => fetch(env.NEXT_PUBLIC_SUPABASE_URL + r, { headers: h }).then(x => x.json());
  const estudiantes = await get("/rest/v1/estudiante?select=id,cedula&activo=eq.true");
  const porCI = new Map(estudiantes.map(e => [String(e.cedula), e.id]));
  const porId = new Map(estudiantes.map(e => [e.id, String(e.cedula)]));

  for (const { archivo, grupoId } of ARCHIVOS) {
    const wb = XLSX.readFile(path.join("D:/YAP", archivo));
    const nombreHoja = wb.SheetNames.find(n => n.startsWith("ASISTENCIA")) || wb.SheetNames[0];
    const filas = XLSX.utils.sheet_to_json(wb.Sheets[nombreHoja], { header: 1, defval: "" });
    const columnas = [];
    (filas[3] || []).forEach((v, col) => {
      if (typeof v === "number" && v > 40000) columnas.push({ col, fecha: new Date(Date.UTC(1899, 11, 30) + v * 86400000).toISOString().slice(0, 10) });
    });

    // Sesiones del grupo por fecha
    const sesiones = await get(`/rest/v1/sesion_clase?select=id,inicio,codigo&grupo_id=eq.${grupoId}&order=inicio`);
    const sesionPorFecha = new Map(sesiones.map(s => [s.inicio.slice(0, 10), s]));
    const ids = sesiones.map(s => s.id);
    // Lotes por sesiones: cada consulta queda bajo el límite de 1000 filas del REST
    const filasAsist = [];
    for (let i = 0; i < ids.length; i += 10) {
      const lote = await get(`/rest/v1/asistencia?select=sesion_id,estudiante_id,estado&sesion_id=in.(${ids.slice(i, i + 10).join(",")})`);
      filasAsist.push(...lote);
    }
    const estadoPor = new Map(filasAsist.map(f => [`${f.sesion_id}:${f.estudiante_id}`, f.estado]));

    let celdasArchivo = 0, coinciden = 0, difieren = 0, faltanEnBase = 0;
    const detalle = [];
    for (const fila of filas.slice(5).filter(r => r[1] !== "" && r[1] != null)) {
      const ci = String(fila[1]).trim();
      const estudianteId = porCI.get(ci);
      if (!estudianteId) continue;
      for (const { col, fecha } of columnas) {
        const valor = String(fila[col] ?? "").trim().toUpperCase();
        if (valor !== "P" && valor !== "F") continue;
        celdasArchivo++;
        const sesion = sesionPorFecha.get(fecha);
        if (!sesion) { faltanEnBase++; detalle.push(`sin sesión ${fecha} CI ${ci}`); continue; }
        const esperado = valor === "P" ? "Presente" : "Ausente";
        const real = estadoPor.get(`${sesion.id}:${estudianteId}`);
        if (real === esperado) coinciden++;
        else {
          difieren++;
          if (detalle.length < 20) detalle.push(`${fecha} CI ${ci}: archivo ${valor} → base ${real ?? "(sin fila)"}`);
        }
      }
    }
    console.log(`${archivo} (grupo ${grupoId}): celdas archivo ${celdasArchivo} · coinciden ${coinciden} · difieren ${difieren} · sin sesión ${faltanEnBase}`);
    detalle.forEach(d => console.log("  · " + d));
  }
})().catch(e => { console.error("ERROR:", e.message); process.exit(1); });
