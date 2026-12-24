import { supabaseServer as sb } from "./supabase";
import { supabaseAuth } from "./supabase-auth";
import { cookies } from "next/headers";

/* ══════════════ Tipos ══════════════ */
export interface Grupo { id: number; codigo: string; nombre: string; descripcion: string | null; fecha_inicio: string | null; fecha_fin: string | null; estado: string; }
export interface Estudiante { id: number; cedula: string; nombres: string; apellido_paterno: string; apellido_materno: string | null; apellidos_nombres: string | null; telefono: string | null; correo: string | null; token: string; activo: boolean; grupo_id: number | null; user_id: string | null; origen: string; carrera: string | null; }
export interface FilaExcel { ci: string; apellidosNombres: string; grupo: string; carrera: string; celular: string; correo: string; }
export interface ResumenImportacion { gruposCreados: number; gruposExistentes: number; estudiantesCreados: number; estudiantesActualizados: number; filasOmitidas: number; errores: string[]; }
export interface Sesion { id: number; grupo_id: number; numero: number; codigo: string; tema: string | null; inicio: string; cierre_previsto: string | null; cerrada_at: string | null; estado: string; }
export interface FilaAsistencia { id: number; sesion_id: number; estudiante_id: number; fecha_registro: string; estado: string; }

export const nombreCompleto = (e: Estudiante) =>
  [e.nombres, e.apellido_paterno, e.apellido_materno].filter(s => s && s.trim()).join(" ").replace(/\s+/g, " ").trim();

/* ══════════════ Utilidades ══════════════ */
export function error(mensaje: string, codigo = 400) { return { error: mensaje, codigo }; }

const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function codigoAleatorio() {
  return Array.from({ length: 6 }, () => ALFABETO[Math.floor(Math.random() * ALFABETO.length)]).join("");
}

export async function parametros(): Promise<Record<string, string>> {
  const { data } = await sb.from("parametro").select("clave, valor");
  return Object.fromEntries((data ?? []).map(p => [p.clave, p.valor]));
}
const num = (v: string | undefined, d: number) => { const n = parseFloat(v ?? ""); return isNaN(n) ? d : n; };

/** Cookie que mantiene la sesión del estudiante (identificación por carnet). */
export const COOKIE_CARNET = "ca_carnet";

/** Valida que el carnet exista y esté activo (identificación del estudiante). */
export async function validarCarnet(cedula: string) {
  const ci = cedula.trim();
  if (ci.length < 5) return error("Ingresa tu número de carnet (cédula)");
  const { data: ficha } = await sb.from("estudiante").select("*").eq("cedula", ci).eq("activo", true).maybeSingle();
  if (!ficha) return error("Ese carnet no está en la base de datos. Verificá el número o contactá a tu docente.", 404);
  return { ok: true, estudiante: ficha };
}

/** Estudiante de la sesión actual (cookie de carnet, ca_carnet). */
export async function estudianteSesionActual(): Promise<Estudiante | null> {
  const c = await cookies();
  const ci = c.get(COOKIE_CARNET)?.value;
  if (!ci) return null;
  const { data } = await sb.from("estudiante").select("*").eq("cedula", ci).eq("activo", true).maybeSingle();
  return data ?? null;
}

export async function politica() {
  const p = await parametros();
  return {
    umbral: num(p.UmbralHabilitacion, 80),
    consecutivas: num(p.InasistenciasConsecutivasAlerta, 2),
    totales: num(p.InasistenciasTotalesAlerta, 4),
    margen: num(p.MargenProximoLimite, 5),
    periodoInicio: p.PeriodoInicio ?? "2026-11-09",
    periodoFin: p.PeriodoFin ?? "2027-01-20",
    examen1: p.Examen1Fecha ?? "2026-12-18",
    examen2: p.Examen2Fecha ?? "2027-01-20",
    anticipacion: num(p.MinAnticipacion, 20),
    zona: p.zona_horaria || "America/La_Paz",
  };
}

async function auditar(usuario: string, accion: string, detalle: string) {
  await sb.from("auditoria").insert({ usuario, accion, detalle });
}

/* ══════════════ Grupos ══════════════ */
export async function listarGrupos() {
  // Consultas en lote (3 en total): con la versión por-grupo eran 4 consultas
  // por grupo y la página tardaba en cargar.
  const { data: grupos } = await sb.from("grupo").select("*").order("id");
  const { data: estudiantes } = await sb.from("estudiante").select("grupo_id").eq("activo", true);
  const { data: sesiones } = await sb.from("sesion_clase").select("id, grupo_id, estado").order("inicio", { ascending: false });
  const estPor = new Map<number, number>();
  for (const e of estudiantes ?? []) if (e.grupo_id) estPor.set(e.grupo_id, (estPor.get(e.grupo_id) ?? 0) + 1);
  return (grupos ?? []).map(g => {
    const del = (sesiones ?? []).filter(s => s.grupo_id === g.id);
    return {
      ...g, estudiantes: estPor.get(g.id) ?? 0, sesiones: del.length,
      sesionesCerradas: del.filter(s => s.estado === "Cerrada").length,
      sesionAbiertaId: del.find(s => s.estado === "Abierta")?.id ?? null,
    };
  });
}

export async function crearGrupo(nombre: string, descripcion: string) {
  if (nombre.trim().length < 2) return error("El nombre del grupo es obligatorio (mínimo 2 caracteres)");
  let n = (await sb.from("grupo").select("id", { count: "exact", head: true })).count ?? 0;
  n += 1;
  let codigo = `G-${String(n).padStart(3, "0")}`;
  while ((await sb.from("grupo").select("id").eq("codigo", codigo).maybeSingle()).data) {
    n += 1; codigo = `G-${String(n).padStart(3, "0")}`;
  }
  const { data, err } = await insertar("grupo", {
    codigo, nombre: nombre.trim(), descripcion: descripcion?.trim() || null,
    fecha_inicio: new Date().toISOString().slice(0, 10), estado: "Activo",
  });
  if (err) return error(err);
  await auditar("admin", "CrearGrupo", `Grupo ${nombre} (${codigo}) creado`);
  return { grupo: data };
}
export const crearGrupoAction = crearGrupo;

async function insertar(tabla: string, fila: Record<string, unknown>) {
  const { data, error: err } = await sb.from(tabla).insert(fila).select().single();
  return { data, err: err?.message ?? null };
}

export async function actualizarGrupo(id: number, nombre: string, descripcion: string) {
  const { count: ses } = await sb.from("sesion_clase").select("id", { count: "exact", head: true }).eq("grupo_id", id);
  if ((ses ?? 0) > 0) return error("No se puede modificar: el grupo tiene sesiones o asistencias registradas", 409);
  const { error: err } = await sb.from("grupo").update({ nombre: nombre.trim(), descripcion: descripcion?.trim() || null }).eq("id", id);
  if (err) return error(err.message);
  await auditar("admin", "EditarGrupo", `Grupo ${id} actualizado`);
  return { ok: true };
}

export async function cerrarGrupo(id: number) {
  const { error: err } = await sb.from("grupo").update({ estado: "Cerrado" }).eq("id", id);
  if (err) return error(err.message);
  await auditar("admin", "CerrarGrupo", `Grupo ${id} cerrado`);
  return { ok: true };
}

export async function eliminarGrupo(id: number) {
  const { data: grupo } = await sb.from("grupo").select("*").eq("id", id).maybeSingle();
  if (!grupo) return error("Grupo no encontrado", 404);
  if (grupo.estado !== "Cerrado") return error("Solo se pueden eliminar grupos cerrados. Cierra el grupo primero.", 409);
  const { data: sesiones } = await sb.from("sesion_clase").select("id").eq("grupo_id", id);
  const ids = (sesiones ?? []).map(s => s.id);
  if (ids.length) {
    await sb.from("asistencia").delete().in("sesion_id", ids);
    await sb.from("sesion_clase").delete().in("id", ids);
  }
  await sb.from("estudiante").update({ grupo_id: null }).eq("grupo_id", id);
  await sb.from("grupo").delete().eq("id", id);
  await auditar("admin", "EliminarGrupo", `Grupo ${grupo.nombre} (${grupo.codigo}) eliminado con ${ids.length} sesión(es); sus estudiantes quedaron sin grupo`);
  return { ok: true };
}

/* ══════════════ Estudiantes (lista informativa) ══════════════ */
const COMPUTABLES = ["Presente"];

export async function conteoEstudiante(estudianteId: number) {
  const { data: e } = await sb.from("estudiante").select("grupo_id").eq("id", estudianteId).maybeSingle();
  if (!e?.grupo_id) return { computo: 0, total: 0, pct: 0, elegible: false };
  const { data: sesiones } = await sb.from("sesion_clase").select("id").eq("grupo_id", e.grupo_id).eq("estado", "Cerrada");
  const ids = (sesiones ?? []).map(s => s.id);
  if (!ids.length) return { computo: 0, total: 0, pct: 0, elegible: false };
  const { data: filas } = await sb.from("asistencia").select("estado").in("sesion_id", ids).eq("estudiante_id", estudianteId);
  const computo = (filas ?? []).filter(f => COMPUTABLES.includes(f.estado)).length;
  const pct = Math.round((computo * 100 / ids.length) * 100) / 100;
  const { umbral } = await politica();
  return { computo, total: ids.length, pct, elegible: pct >= umbral };
}

export async function listarEstudiantes(grupoId: number) {
  // En lote (4 consultas fijas): la versión anterior hacía 4 consultas por
  // estudiante (conteoEstudiante) y la lista tardaba demasiado en grupos grandes.
  const { data } = await sb.from("estudiante").select("*").eq("grupo_id", grupoId).eq("activo", true)
    .order("apellido_paterno").order("nombres");
  const { data: sesiones } = await sb.from("sesion_clase").select("id").eq("grupo_id", grupoId).eq("estado", "Cerrada");
  const idsSesion = (sesiones ?? []).map(s => s.id);
  const idsEst = (data ?? []).map(e => e.id);
  const filas = idsSesion.length && idsEst.length
    ? (await sb.from("asistencia").select("estudiante_id, estado").in("sesion_id", idsSesion).in("estudiante_id", idsEst)).data ?? []
    : [];
  const { umbral } = await politica();
  const porEst = new Map<number, number>();
  for (const f of filas) if (COMPUTABLES.includes(f.estado)) porEst.set(f.estudiante_id, (porEst.get(f.estudiante_id) ?? 0) + 1);
  return (data ?? []).map(e => {
    const total = idsSesion.length;
    const asistencias = porEst.get(e.id) ?? 0;
    const porcentaje = total ? Math.round((asistencias * 100 / total) * 100) / 100 : 0;
    return { ...e, nombre: nombreCompleto(e), asistencias, totalSesiones: total, porcentaje, elegible: porcentaje >= umbral };
  });
}

export async function estudiantesSinGrupo() {
  const { data } = await sb.from("estudiante").select("*").eq("activo", true).is("grupo_id", null)
    .order("apellido_paterno").order("nombres");
  return (data ?? []).map(e => ({ ...e, nombre: nombreCompleto(e) }));
}

export async function asignarGrupo(estudianteId: number, grupoId: number) {
  const { data: e } = await sb.from("estudiante").select("*").eq("id", estudianteId).maybeSingle();
  const { data: g } = await sb.from("grupo").select("*").eq("id", grupoId).maybeSingle();
  if (!e || !g) return error("Estudiante o grupo no encontrado", 404);
  const { error: err } = await sb.from("estudiante").update({ grupo_id: grupoId }).eq("id", estudianteId);
  if (err) return error(err.message);
  await auditar("admin", "AsignarGrupo", `${nombreCompleto(e)} (${e.cedula}) asignado al grupo ${g.nombre} (${g.codigo})`);
  return { ok: true };
}

/* ══════════════ Edición de estudiantes (admin) ══════════════ */
/**
 * Alta manual de un estudiante por parte del administrador, sin importación
 * ni registro propio: se agrega directo al grupo indicado (o sin grupo).
 */
export async function crearEstudianteAdmin(p: {
  cedula: string; nombres: string; apellidoPaterno?: string; apellidoMaterno?: string;
  telefono?: string; correo?: string; carrera?: string; grupoId?: number | null;
}) {
  const ci = p.cedula.trim();
  if (ci.length < 5) return error("La cédula es obligatoria");
  if (!p.nombres?.trim()) return error("El nombre es obligatorio");
  const { data: dup } = await sb.from("estudiante").select("id").eq("cedula", ci).maybeSingle();
  if (dup) return error(`Ya existe un estudiante con la cédula ${ci}. Usá la edición (✏) para modificarlo.`, 409);

  const paterno = p.apellidoPaterno?.trim() || "";
  const materno = p.apellidoMaterno?.trim() || "";
  const { data, err } = await insertar("estudiante", {
    cedula: ci, nombres: p.nombres.trim(),
    apellido_paterno: paterno, apellido_materno: materno || null,
    apellidos_nombres: [paterno, materno, p.nombres.trim()].filter(Boolean).join(" "),
    telefono: p.telefono?.trim() || null, correo: p.correo?.trim() || null,
    carrera: p.carrera?.trim() || null,
    grupo_id: p.grupoId ?? null, activo: true, origen: "Autoregistro",
  });
  if (err) return error(err);
  await auditar("admin", "CrearEstudiante",
    `${[p.nombres.trim(), paterno, materno].filter(Boolean).join(" ")} (${ci}) agregado manualmente${p.grupoId ? " y asignado a grupo" : " sin grupo"}`);
  return { estudiante: data, mensaje: "Estudiante agregado correctamente" };
}

/**
 * El administrador puede modificar todos los campos de una ficha, incluso si
 * proviene de la lista oficial o está vinculada a una cuenta.
 */
export async function actualizarEstudianteAdmin(id: number, p: {
  cedula: string; nombres: string; apellidoPaterno: string; apellidoMaterno?: string;
  telefono?: string; correo?: string; carrera?: string; grupoId?: number | null;
}) {
  const ci = p.cedula.trim();
  if (ci.length < 5) return error("La cédula es obligatoria");
  if (!p.nombres?.trim()) return error("El nombre es obligatorio");
  const { data: dup } = await sb.from("estudiante").select("id").eq("cedula", ci).neq("id", id).maybeSingle();
  if (dup) return error(`Ya existe otro estudiante con la cédula ${ci}`, 409);

  const paterno = p.apellidoPaterno?.trim() || "";
  const materno = p.apellidoMaterno?.trim() || "";
  const upd: Record<string, unknown> = {
    cedula: ci, nombres: p.nombres.trim(),
    apellido_paterno: paterno, apellido_materno: materno || null,
    apellidos_nombres: [paterno, materno, p.nombres.trim()].filter(Boolean).join(" "),
    telefono: p.telefono?.trim() || null,
    correo: p.correo?.trim() || null,
    carrera: p.carrera?.trim() || null,
  };
  if (p.grupoId !== undefined) upd.grupo_id = p.grupoId;

  const { data: previa } = await sb.from("estudiante").select("cedula").eq("id", id).maybeSingle();
  const { error: err } = await sb.from("estudiante").update(upd).eq("id", id);
  if (err) return error(err.message);
  await auditar("admin", "EditarEstudiante",
    `Estudiante ${id} (${previa?.cedula ?? "?"}): cédula→${ci}, nombre→${p.nombres.trim()}${p.grupoId !== undefined ? ", grupo actualizado" : ""}`);
  return { ok: true };
}

/* ══════════════ Sesiones ══════════════ */
async function codigoUnicoSesion() {
  while (true) {
    const codigo = codigoAleatorio();
    const { data } = await sb.from("sesion_clase").select("id").eq("codigo", codigo).maybeSingle();
    if (!data) return codigo;
  }
}

/**
 * Convierte "YYYY-MM-DDTHH:mm" (hora local del instituto, según la zona
 * configurada) a un instante UTC correcto. Sin esto, un servidor en UTC
 * (Vercel) interpretaría la hora local y las sesiones programadas quedarían
 * "en el pasado".
 */
export function utcDesdeHoraLocal(fechaHora: string, zonaHoraria: string): Date {
  const [fecha, hora = "00:00"] = fechaHora.split("T");
  const [y, m, d] = fecha.split("-").map(Number);
  const [hh, mm] = hora.split(":").map(Number);
  const comoUTC = Date.UTC(y, m - 1, d, hh, mm);
  // Qué hora UTC muestra la zona horaria en ese instante → desfase a aplicar
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: zonaHoraria, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date(comoUTC)).map(x => [x.type, x.value]));
  const hUTC = +p.hour === 24 ? 0 : +p.hour;
  const desfasaje = comoUTC - Date.UTC(+p.year, +p.month - 1, +p.day, hUTC, +p.minute);
  return new Date(comoUTC + desfasaje);
}

export async function crearSesion(grupoId: number, tema: string, duracionMin: number, fechaHora?: string, enlaceVirtual?: string) {
  const { data: grupo } = await sb.from("grupo").select("*").eq("id", grupoId).maybeSingle();
  if (!grupo) return error("Grupo no encontrado", 404);
  if (grupo.estado !== "Activo") return error("El grupo está cerrado", 409);
  if (duracionMin < 5 || duracionMin > 480) return error("La duración debe estar entre 5 y 480 minutos");

  const programada = !!fechaHora;
  const p = await parametros();
  const inicio = programada ? utcDesdeHoraLocal(fechaHora!, p.zona_horaria || "America/La_Paz") : new Date();
  if (programada && inicio.getTime() <= Date.now()) return error("La fecha y hora de la sesión debe ser en el futuro");
  const fin = new Date(inicio.getTime() + duracionMin * 60000);

  // Solo se rechaza si la ventana coincide (solapa) con otra sesión abierta o programada.
  const { data: activas } = await sb.from("sesion_clase").select("id, inicio, cierre_previsto, estado")
    .eq("grupo_id", grupoId).in("estado", ["Abierta", "Programada"]);
  const solapa = (activas ?? []).some(s => inicio < new Date(s.cierre_previsto ?? s.inicio) && new Date(s.inicio) < fin);
  if (solapa) return error("La fecha y hora indicadas coinciden con otra sesión programada o abierta del grupo", 409);

  const { count } = await sb.from("sesion_clase").select("id", { count: "exact", head: true }).eq("grupo_id", grupoId);
  const { data: sesion, err } = await insertar("sesion_clase", {
    grupo_id: grupoId, numero: (count ?? 0) + 1, codigo: await codigoUnicoSesion(),
    tema: tema?.trim() || null, inicio: inicio.toISOString(), cierre_previsto: fin.toISOString(),
    estado: programada ? "Programada" : "Abierta",
    enlace_virtual: enlaceVirtual?.trim() || null,
  });
  if (err) return error(err);
  return { sesion, grupo: grupo.nombre };
}

/**
 * Programación en lote: una sesión Programada por cada fecha del rango que
 * caiga en los días de semana elegidos, para cada grupo seleccionado — todas
 * con la misma hora, duración y enlace virtual (horario general del curso).
 * Se omiten (sin abortar el lote) las fechas pasadas o que solapen con otra
 * sesión abierta/programada del grupo.
 */
export async function crearSesionesLote(p: {
  grupoIds: number[]; hora: string; duracionMin: number; enlaceVirtual?: string; tema?: string;
  fechaDesde: string; fechaHasta: string; diasSemana: number[];
}) {
  const ids = [...new Set((p.grupoIds ?? []).filter(n => Number.isInteger(n) && n > 0))];
  if (!ids.length) return error("Elegí al menos un grupo");
  if (!/^\d{2}:\d{2}$/.test(p.hora ?? "")) return error("Indicá la hora de la clase");
  if (p.duracionMin < 5 || p.duracionMin > 480) return error("La duración debe estar entre 5 y 480 minutos");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.fechaDesde ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(p.fechaHasta ?? ""))
    return error("Indicá el rango de fechas");
  if (p.fechaDesde > p.fechaHasta) return error("La fecha inicial es posterior a la final");
  const dias = new Set((p.diasSemana ?? []).filter(d => d >= 0 && d <= 6)); // getUTCDay: 0=dom … 6=sáb
  if (!dias.size) return error("Elegí al menos un día de la semana");

  const { data: grupos } = await sb.from("grupo").select("*").in("id", ids).eq("estado", "Activo");
  if (!grupos?.length) return error("No hay grupos activos en la selección", 404);
  const params = await parametros();
  const zona = params.zona_horaria || "America/La_Paz";
  const ahoraMs = Date.now();

  // Sesiones existentes de esos grupos: base de numeración + ventanas ocupadas.
  const { data: existentes } = await sb.from("sesion_clase")
    .select("grupo_id, numero, inicio, cierre_previsto, estado").in("grupo_id", ids);
  const maxNum = new Map<number, number>();
  const ocupadas = new Map<number, { ini: number; fin: number }[]>();
  for (const s of existentes ?? []) {
    maxNum.set(s.grupo_id, Math.max(maxNum.get(s.grupo_id) ?? 0, s.numero));
    if (s.estado === "Abierta" || s.estado === "Programada") {
      if (!ocupadas.has(s.grupo_id)) ocupadas.set(s.grupo_id, []);
      ocupadas.get(s.grupo_id)!.push({ ini: new Date(s.inicio).getTime(), fin: new Date(s.cierre_previsto ?? s.inicio).getTime() });
    }
  }

  const programadas: { grupoId: number; inicio: Date; fin: Date }[] = [];
  const omitidas: { grupo: string; fecha: string; motivo: string }[] = [];
  const [iy, im, idd] = p.fechaDesde.split("-").map(Number);
  const [fy, fm, fd] = p.fechaHasta.split("-").map(Number);
  for (let cur = Date.UTC(iy, im - 1, idd), fin = Date.UTC(fy, fm - 1, fd); cur <= fin; cur += 86400000) {
    const dt = new Date(cur);
    const clave = dt.toISOString().slice(0, 10);
    if (!dias.has(dt.getUTCDay())) continue;
    const inicio = utcDesdeHoraLocal(`${clave}T${p.hora}`, zona);
    const finSesion = new Date(inicio.getTime() + p.duracionMin * 60000);
    if (inicio.getTime() <= ahoraMs) {
      for (const g of grupos) omitidas.push({ grupo: `${g.nombre} (${g.codigo})`, fecha: clave, motivo: "fecha pasada" });
      continue;
    }
    for (const g of grupos) {
      if (!ocupadas.has(g.id)) ocupadas.set(g.id, []);
      const lista = ocupadas.get(g.id)!;
      if (lista.some(w => inicio.getTime() < w.fin && w.ini < finSesion.getTime())) {
        omitidas.push({ grupo: `${g.nombre} (${g.codigo})`, fecha: clave, motivo: "solapa con otra sesión" });
        continue;
      }
      lista.push({ ini: inicio.getTime(), fin: finSesion.getTime() }); // también bloquea duplicados dentro del lote
      programadas.push({ grupoId: g.id, inicio, fin: finSesion });
    }
  }

  if (!programadas.length)
    return error("Nada para programar: todas las fechas del rango quedaron omitidas (pasadas o solapadas)");

  // Códigos únicos para todo el lote (verificación en una sola consulta).
  const codigos = new Set<string>();
  while (codigos.size < programadas.length) {
    const c = codigoAleatorio();
    if (!codigos.has(c)) codigos.add(c);
  }
  for (let intento = 0; intento < 5; intento++) {
    const { data: chocan } = await sb.from("sesion_clase").select("codigo").in("codigo", [...codigos]);
    if (!chocan?.length) break;
    for (const c of chocan) {
      codigos.delete(c.codigo);
      while (codigos.size < programadas.length) { const n = codigoAleatorio(); if (!codigos.has(n)) codigos.add(n); }
    }
  }

  const listaCodigos = [...codigos];
  const sigNum = new Map<number, number>();
  const filas = programadas.map((s, i) => {
    const n = (sigNum.get(s.grupoId) ?? 0) + 1;
    sigNum.set(s.grupoId, n);
    return {
      grupo_id: s.grupoId, numero: (maxNum.get(s.grupoId) ?? 0) + n,
      codigo: listaCodigos[i],
      tema: p.tema?.trim() || null, inicio: s.inicio.toISOString(), cierre_previsto: s.fin.toISOString(),
      estado: "Programada", enlace_virtual: p.enlaceVirtual?.trim() || null,
    };
  });
  const { data: creadas, error: err } = await sb.from("sesion_clase").insert(filas).select();
  if (err) return error(err.message);
  await auditar("admin", "ProgramarSesionLote",
    `${creadas?.length ?? 0} sesiones programadas para ${grupos.length} grupo(s) [${grupos.map(g => g.codigo).join(", ")}] ` +
    `del ${p.fechaDesde} al ${p.fechaHasta} a las ${p.hora} (${zona})${p.enlaceVirtual ? " con enlace virtual" : ""}` +
    (omitidas.length ? `; ${omitidas.length} omitidas` : ""));
  return {
    ok: true,
    mensaje: `${creadas?.length ?? 0} sesiones programadas${omitidas.length ? ` · ${omitidas.length} omitidas (pasadas o solapadas)` : ""}`,
    creadas: creadas?.length ?? 0, omitidas,
  };
}

export async function abrirSesion(id: number) {
  const { data: s } = await sb.from("sesion_clase").select("*").eq("id", id).maybeSingle();
  if (!s) return error("Sesión no encontrada", 404);
  if (s.estado !== "Programada") return error("Solo se pueden abrir sesiones programadas", 409);
  const { data: otras } = await sb.from("sesion_clase").select("id").eq("grupo_id", s.grupo_id).eq("estado", "Abierta").neq("id", id);
  if ((otras ?? []).length) return error("Ya existe una sesión abierta para este grupo", 409);
  const duracion = s.cierre_previsto ? Math.max(5, Math.round((new Date(s.cierre_previsto).getTime() - new Date(s.inicio).getTime()) / 60000)) : 60;
  const ahora = new Date();
  const { error: err } = await sb.from("sesion_clase").update({
    inicio: ahora.toISOString(), cierre_previsto: new Date(ahora.getTime() + duracion * 60000).toISOString(), estado: "Abierta",
  }).eq("id", id);
  if (err) return error(err.message);
  return { ok: true };
}

export async function cancelarSesion(id: number) {
  const { data: s } = await sb.from("sesion_clase").select("*").eq("id", id).maybeSingle();
  if (!s) return error("Sesión no encontrada", 404);
  if (s.estado === "Cancelada") return error("La sesión ya estaba cancelada", 409);
  await sb.from("asistencia").delete().eq("sesion_id", id);
  await sb.from("sesion_clase").update({ estado: "Cancelada" }).eq("id", id);
  await auditar("admin", "CancelarSesion", `Sesión ${id} (${s.codigo}) cancelada; sus asistencias fueron eliminadas`);
  return { ok: true };
}

export async function listarSesiones(grupoId: number) {
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado
  // 2 consultas fijas en vez de una por sesión.
  const { data } = await sb.from("sesion_clase").select("*").eq("grupo_id", grupoId).order("inicio", { ascending: false });
  const ids = (data ?? []).map(s => s.id);
  const { data: asist } = ids.length
    ? await sb.from("asistencia").select("sesion_id").in("sesion_id", ids).neq("estado", "Ausente")
    : { data: [] as { sesion_id: number }[] };
  const conteo = new Map<number, number>();
  for (const a of asist ?? []) conteo.set(a.sesion_id, (conteo.get(a.sesion_id) ?? 0) + 1);
  return (data ?? []).map(s => ({ ...s, presentes: conteo.get(s.id) ?? 0 }));
}

export async function detalleSesion(id: number) {
  const { data: s } = await sb.from("sesion_clase").select("*, grupo:grupo_id(nombre, codigo)").eq("id", id).maybeSingle();
  if (!s) return null;
  const { data: estudiantes } = await sb.from("estudiante").select("*").eq("grupo_id", s.grupo_id).eq("activo", true);
  const { data: asist } = await sb.from("asistencia").select("*").eq("sesion_id", id);
  const presentesIds = new Set((asist ?? []).filter(a => a.estado !== "Ausente").map(a => a.estudiante_id));
  const nombres = new Map((estudiantes ?? []).map(e => [e.id, nombreCompleto(e)]));
  const gInfo = s.grupo as unknown as { nombre: string; codigo: string };
  return {
    id: s.id, grupo_id: s.grupo_id, grupo: gInfo?.nombre ?? "", grupoCodigo: gInfo?.codigo ?? "",
    numero: s.numero, codigo: s.codigo, tema: s.tema, inicio: s.inicio,
    cierre_previsto: s.cierre_previsto, estado: s.estado,
    totalEstudiantes: estudiantes?.length ?? 0,
    presentes: (asist ?? []).filter(a => a.estado !== "Ausente")
      .map(a => ({ estudiante_id: a.estudiante_id, nombre: nombres.get(a.estudiante_id) ?? "?", fecha: a.fecha_registro, estado: a.estado }))
      .sort((a, b) => a.fecha < b.fecha ? -1 : 1),
    ausentes: (estudiantes ?? []).filter(e => !presentesIds.has(e.id)).map(e => ({ id: e.id, nombre: nombreCompleto(e), cedula: e.cedula })),
  };
}

export async function sesionesAbiertas() {
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado
  const { data } = await sb.from("sesion_clase").select("*").eq("estado", "Abierta").order("inicio", { ascending: false });
  const lista = [];
  for (const s of data ?? []) {
    const { data: g } = await sb.from("grupo").select("nombre").eq("id", s.grupo_id).maybeSingle();
    lista.push({ ...s, grupo: g?.nombre ?? "" });
  }
  return lista;
}

/* ══════════════ Registro de asistencia ══════════════ */
/**
 * Autoregistro de asistencia al ingresar al aplicativo: si el estudiante
 * entra durante el horario de una clase programada de su grupo, la
 * autenticación cuenta como asistencia. Los reingresos no duplican el
 * registro (control por sesión/estudiante).
 */
export async function registrarIngresoComoAsistencia(ficha: Estudiante) {
  if (!ficha.grupo_id) return null;
  const s = await sesionVigente(ficha.grupo_id); // Abierta o Programada dentro de la ventana (con anticipación)
  if (!s) return null;
  const { data: dup } = await sb.from("asistencia").select("id").eq("sesion_id", s.id).eq("estudiante_id", ficha.id).limit(1).maybeSingle();
  if (dup) return null;
  const ahoraISO = new Date().toISOString();
  await insertar("asistencia", {
    sesion_id: s.id, estudiante_id: ficha.id, fecha_registro: ahoraISO, estado: "Presente", metodo_registro: "Ingreso",
  });
  // Apertura automática por el primer ingreso registrado
  if (s.estado === "Programada") {
    await sb.from("sesion_clase").update({ estado: "Abierta" }).eq("id", s.id);
    await auditar("SACAE-auto", "AutoApertura", `Sesión ${s.id} (Clase N.º ${String(s.numero).padStart(2, "0")}) abierta automáticamente por el primer ingreso registrado`);
    s.estado = "Abierta";
  }
  await auditar("SACAE-auto", "AsistenciaPorIngreso",
    `${nombreCompleto(ficha)} (${ficha.cedula}) registró asistencia por ingreso a la Clase N.º ${String(s.numero).padStart(2, "0")}`);
  return s;
}

async function sesionVigenteDeGrupo(codigoGrupo: string) {
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado
  const { data: grupo } = await sb.from("grupo").select("*").eq("codigo", codigoGrupo.toUpperCase()).maybeSingle();
  if (!grupo) return { err: error("Grupo no encontrado. Verifica el código QR.", 404) };
  if (grupo.estado !== "Activo") return { err: error("El grupo está cerrado", 409) };
  const s = await sesionVigente(grupo.id);
  if (!s) return { err: error("No hay una sesión de clase abierta para este grupo en este momento", 410) };
  return { grupo, sesion: s };
}

/** Minutos de anticipación: el registro (y el enlace virtual) se habilitan antes de la hora programada. */
async function anticipacionMinutos(): Promise<number> {
  const p = await parametros();
  return num(p.MinAnticipacion, 20);
}

/**
 * Sesión vigente del grupo: la Abierta del docente o, si no la abrió aún,
 * una Programada cuya ventana (con anticipación) ya comenzó. Las clases
 * pasadas de tiempo o futuras no cuentan.
 */
export async function sesionVigente(grupoId: number): Promise<Sesion | null> {
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado
  const anticipacion = await anticipacionMinutos();
  const ahora = Date.now();
  const { data: candidatas } = await sb.from("sesion_clase").select("*")
    .eq("grupo_id", grupoId).in("estado", ["Abierta", "Programada"]).order("inicio");
  return (candidatas ?? []).find(s => {
    const inicioMs = new Date(s.inicio).getTime() - anticipacion * 60000;
    const cierreMs = s.cierre_previsto ? new Date(s.cierre_previsto).getTime() : Infinity;
    return ahora >= inicioMs && ahora <= cierreMs;
  }) ?? null;
}

function validarVentana(s: Sesion, anticipacion = 20, zona = "America/La_Paz") {
  const ahora = Date.now();
  const inicioMs = new Date(s.inicio).getTime() - anticipacion * 60000;
  if (ahora < inicioMs) {
    const faltan = Math.ceil((inicioMs - ahora) / 60000);
    return error(`La clase aún no comienza (inicio programado: ${new Date(s.inicio).toLocaleString("es", { timeZone: zona })}). El registro se habilita ${anticipacion} minutos antes.`, 410);
  }
  if (s.cierre_previsto && ahora > new Date(s.cierre_previsto).getTime())
    return error("El tiempo programado para la clase ya finalizó", 410);
  return null;
}

export async function marcarAsistencia(p: { codigoGrupo?: string; codigo?: string; cedula?: string; token?: string }) {
  let sesion: Sesion | null = null;
  let nombreGrupo = "";

  if (p.codigoGrupo) {
    const r = await sesionVigenteDeGrupo(p.codigoGrupo);
    if ("err" in r && r.err) return r.err;
    sesion = (r as { sesion: Sesion }).sesion;
  } else if (p.codigo) {
    const { data } = await sb.from("sesion_clase").select("*").eq("codigo", p.codigo.toUpperCase()).maybeSingle();
    if (!data) return error("Sesión no encontrada. Verifica el código QR.", 404);
    sesion = data;
  }
  if (!sesion) return error("Código de sesión requerido");

  if (sesion.estado !== "Abierta" && sesion.estado !== "Programada") return error("La sesión de clase no está abierta", 410);
  const pol = await politica();
  const v = validarVentana(sesion, pol.anticipacion, pol.zona);
  if (v) return v;

  // Apertura automática: la primera asistencia dentro de la ventana abre la sesión
  if (sesion.estado === "Programada") {
    await sb.from("sesion_clase").update({ estado: "Abierta" }).eq("id", sesion.id);
    await auditar("SACAE-auto", "AutoApertura", `Sesión ${sesion.id} (Clase N.º ${String(sesion.numero).padStart(2, "0")}) abierta automáticamente por el primer registro de asistencia`);
    sesion.estado = "Abierta";
  }

  let estudiante: Estudiante | null = null;
  if (p.token) {
    const { data } = await sb.from("estudiante").select("*").eq("token", p.token.toLowerCase()).eq("activo", true).maybeSingle();
    estudiante = data;
    if (!estudiante) return error("QR no reconocido", 404);
  } else if (p.cedula) {
    const { data } = await sb.from("estudiante").select("*").eq("cedula", p.cedula.trim()).eq("activo", true).maybeSingle();
    if (!data) return error("No existe un estudiante registrado con esa cédula. Regístrate primero en la opción de registro.", 404);
    estudiante = data;
  } else {
    return error("Identifícate con tu cédula o escanea tu QR personal");
  }
  if (!estudiante) return error("Identifícate con tu cédula o escanea tu QR personal");

  const { data: g } = await sb.from("grupo").select("nombre").eq("id", sesion.grupo_id).maybeSingle();
  nombreGrupo = g?.nombre ?? "";

  // Asignación automática de grupo si el estudiante aún no tiene uno.
  if (estudiante.grupo_id === null) {
    await sb.from("estudiante").update({ grupo_id: sesion.grupo_id }).eq("id", estudiante.id);
    const { data: gAsig } = await sb.from("grupo").select("nombre, codigo").eq("id", sesion.grupo_id).maybeSingle();
    await auditar("SACAE-auto", "AutoAsignacionGrupo",
      `${nombreCompleto(estudiante)} (${estudiante.cedula}) asignado automáticamente al grupo ${gAsig?.nombre} (${gAsig?.codigo}) al registrar asistencia`);
  } else if (estudiante.grupo_id !== sesion.grupo_id) {
    const { data: gOtro } = await sb.from("grupo").select("nombre").eq("id", estudiante.grupo_id).maybeSingle();
    return error(`Ya perteneces al grupo ${gOtro?.nombre}. La asistencia debe registrarse en el QR de tu grupo.`, 403);
  }

  const { data: dup } = await sb.from("asistencia").select("id").eq("sesion_id", sesion.id).eq("estudiante_id", estudiante.id).maybeSingle();
  if (dup) return error("Ya tienes asistencia registrada en esta sesión", 409);

  const ahora = new Date().toISOString();
  await insertar("asistencia", {
    sesion_id: sesion.id, estudiante_id: estudiante.id, fecha_registro: ahora, estado: "Presente", metodo_registro: "QR",
  });

  const c = await conteoEstudianteConSesion(estudiante.id, sesion.grupo_id);
  const { umbral } = await politica();

  return {
    estudiante: nombreCompleto(estudiante), cedula: estudiante.cedula, grupo: nombreGrupo,
    sesion: `Clase N.º ${String(sesion.numero).padStart(2, "0")}`, estado: "Presente", hora: ahora,
    asistenciasAcumuladas: c.computo, porcentaje: c.pct, elegibleExamen: c.pct >= umbral, umbral,
  };
}

async function conteoEstudianteConSesion(estudianteId: number, grupoId: number) {
  const { data: sesiones } = await sb.from("sesion_clase").select("id").eq("grupo_id", grupoId).eq("estado", "Cerrada");
  const ids = (sesiones ?? []).map(s => s.id);
  const { count: computo } = await sb.from("asistencia").select("id", { count: "exact", head: true })
    .eq("estudiante_id", estudianteId).in("sesion_id", ids.length ? ids : [-1]).in("estado", COMPUTABLES);
  const total = ids.length;
  return { computo: computo ?? 0, total, pct: total ? Math.round(((computo ?? 0) * 100 / total) * 100) / 100 : 0 };
}

/**
 * Edición manual de una asistencia desde la matriz de reportes: crea la fila
 * si no existe (metodo_registro Manual) o actualiza su estado.
 */
export async function cambiarAsistencia(p: { sesionId: number; estudianteId: number; presente: boolean }) {
  const estado = p.presente ? "Presente" : "Ausente";
  const { data: fila } = await sb.from("asistencia").select("id, estado").eq("sesion_id", p.sesionId).eq("estudiante_id", p.estudianteId).maybeSingle();
  if (fila) {
    if (fila.estado === estado) return { ok: true, estado };
    const { error: errUpd } = await sb.from("asistencia").update({ estado, metodo_registro: "Manual", fecha_registro: new Date().toISOString() }).eq("id", fila.id);
    if (errUpd) return error(errUpd.message);
  } else {
    const { error: errIns } = await sb.from("asistencia").insert({
      sesion_id: p.sesionId, estudiante_id: p.estudianteId, estado,
      metodo_registro: "Manual", fecha_registro: new Date().toISOString(),
    });
    if (errIns) return error(errIns.message);
  }
  await auditar("admin", "EditarAsistencia", `Sesión ${p.sesionId}, estudiante ${p.estudianteId}: asistencia → ${estado} (Manual)`);
  return { ok: true, estado };
}

export async function cerrarSesion(id: number, origen: "admin" | "auto" = "admin") {
  const { data: s } = await sb.from("sesion_clase").select("*, grupo:grupo_id(nombre)").eq("id", id).maybeSingle();
  if (!s) return error("Sesión no encontrada", 404);
  // "Programada" también se admite: una clase a la que nadie entró se cierra
  // igual al pasar su horario (todos quedan Ausente), vía sincronización.
  if (s.estado !== "Abierta" && s.estado !== "Programada") return error("La sesión no está abierta", 409);
  const pol = await politica();

  const { data: estudiantes } = await sb.from("estudiante").select("*").eq("grupo_id", s.grupo_id).eq("activo", true);
  const { data: registrados } = await sb.from("asistencia").select("estudiante_id").eq("sesion_id", id);
  const presentesIds = new Set((registrados ?? []).map(r => r.estudiante_id));

  const ausentes = (estudiantes ?? []).filter(e => !presentesIds.has(e.id));
  if (ausentes.length) {
    await sb.from("asistencia").insert(ausentes.map(e => ({
      sesion_id: id, estudiante_id: e.id, fecha_registro: new Date().toISOString(), estado: "Ausente", metodo_registro: "Cierre",
    })));
  }
  await sb.from("sesion_clase").update({ estado: "Cerrada", cerrada_at: new Date().toISOString() }).eq("id", id);

  // Historial del grupo para rachas y porcentajes.
  const { data: sesionesValidas } = await sb.from("sesion_clase").select("id, inicio").eq("grupo_id", s.grupo_id).eq("estado", "Cerrada").order("inicio");
  const ids = (sesionesValidas ?? []).map(x => x.id);
  const filasGrupo = await asistenciasDeSesiones(ids.length ? ids : [-1]);
  const porEst = new Map<number, Map<number, string>>();
  for (const f of filasGrupo ?? []) {
    if (!porEst.has(f.estudiante_id)) porEst.set(f.estudiante_id, new Map());
    porEst.get(f.estudiante_id)!.set(f.sesion_id, f.estado);
  }
  const total = ids.length;
  const nombreDe = new Map((estudiantes ?? []).map(e => [e.id, nombreCompleto(e)]));

  const alertas: { grupo_id: number; tipo: string; nivel: string; mensaje: string }[] = [];
  const agregar = (tipo: string, nivel: string, mensaje: string) =>
    alertas.push({ grupo_id: s.grupo_id, tipo, nivel, mensaje });

  if (ausentes.length) {
    const nivel = ausentes.length >= 3 || ausentes.length * 2 >= (estudiantes?.length ?? 1) ? "Critica" : "Advertencia";
    agregar("Inasistencia", nivel,
      `${ausentes.length} inasistencia(s) en ${s.grupo && (s.grupo as unknown as { nombre: string }).nombre} — Clase N.º ${String(s.numero).padStart(2, "0")}: ` +
      ausentes.map(a => nombreDe.get(a.id)).join(", "));
  } else {
    agregar("Info", "Info", `Clase cerrada con asistencia completa`);
  }

  const bajoUmbral: string[] = [];
  const recurrentes: string[] = [];
  const proximos: string[] = [];
  for (const e of estudiantes ?? []) {
    const porSesion = porEst.get(e.id);
    const computo = porSesion ? [...porSesion.values()].filter(v => COMPUTABLES.includes(v)).length : 0;
    const pct = total ? Math.round((computo * 100 / total) * 100) / 100 : 0;
    let racha = 0;
    for (let i = ids.length - 1; i >= 0; i--) {
      const est = porSesion?.get(ids[i]);
      if (!est || !COMPUTABLES.includes(est)) racha++; else break;
    }
    const faltas = total - computo;
    if (racha >= pol.consecutivas || faltas >= pol.totales)
      recurrentes.push(`${nombreDe.get(e.id)} (${racha} consecutivas, ${faltas} totales)`);
    if (total > 0 && pct < pol.umbral) bajoUmbral.push(`${nombreDe.get(e.id)} (${pct}%)`);
    else if (total > 0 && pct < pol.umbral + pol.margen) proximos.push(`${nombreDe.get(e.id)} (${pct}%)`);
  }
  // Cruce del umbral hacia arriba (habilitación)
  for (const e of estudiantes ?? []) {
    const porSesion = porEst.get(e.id);
    const computo = porSesion ? [...porSesion.values()].filter(v => COMPUTABLES.includes(v)).length : 0;
    const pct = total ? Math.round((computo * 100 / total) * 100) / 100 : 0;
    const ultima = porSesion?.get(ids[ids.length - 1]);
    if (total > 1 && ultima && COMPUTABLES.includes(ultima)) {
      const computoAntes = computo - 1;
      const pctAntes = Math.round((computoAntes * 100 / (total - 1)) * 100) / 100;
      if (pctAntes < pol.umbral && pct >= pol.umbral)
        agregar("Habilitado", "Info", `${nombreDe.get(e.id)} alcanzó ${pct}% de asistencia y queda habilitado para el examen final`);
    }
  }
  if (recurrentes.length) agregar("Consecutivas", "Critica", `Inasistencias recurrentes: ${recurrentes.join("; ")}`);
  if (bajoUmbral.length) {
    const nivel = bajoUmbral.some(x => parseFloat(x.match(/\(([\d.]+)%\)/)?.[1] ?? "100") < pol.umbral - 20) ? "Critica" : "Advertencia";
    agregar("Riesgo", nivel, `Por debajo del ${pol.umbral}%: ${bajoUmbral.join(", ")}`);
  }
  if (proximos.length) agregar("ProximoLimite", "Advertencia", `Próximo(s) al límite (${pol.umbral}%): ${proximos.join(", ")}`);

  if (alertas.length) await sb.from("alerta").insert(alertas);
  await auditar("SACAE-auto", "CerrarSesion",
    `Sesión ${id} cerrada con ${ausentes.length} inasistencia(s)${origen === "auto" ? " (cierre automático al pasar el horario)" : ""}`);
  return { inasistencias: ausentes.map(a => nombreDe.get(a.id)), alertas: alertas.length };
}

/**
 * Sincronización automática de sesiones según los horarios programados:
 *  · Abre (Programada → Abierta) toda clase cuya hora de inicio ya llegó.
 *  · Cierra toda clase que pasó su cierre previsto, registrando ausencias
 *    y recalculando el historial, igual que el cierre manual del admin.
 * Se invoca al cargar las páginas clave (portal del estudiante, grupos,
 * sesión en vivo y QR del grupo) para que el administrador no tenga que
 * abrir ni cerrar cada clase a mano. Limitada a 20 cierres por invocación
 * para no saturar la primera carga tras varios días sin tráfico.
 */
export async function sincronizarSesiones() {
  const ahora = new Date();
  const { data: vencidas } = await sb.from("sesion_clase").select("id")
    .in("estado", ["Abierta", "Programada"]).lt("cierre_previsto", ahora.toISOString()).limit(20);
  for (const s of vencidas ?? []) await cerrarSesion(s.id, "auto");

  const { data: porAbrir } = await sb.from("sesion_clase").select("id, numero").eq("estado", "Programada")
    .lte("inicio", ahora.toISOString()).gt("cierre_previsto", ahora.toISOString());
  for (const s of porAbrir ?? []) {
    await sb.from("sesion_clase").update({ estado: "Abierta" }).eq("id", s.id);
    await auditar("SACAE-auto", "AutoAperturaHorario",
      `Sesión ${s.id} (Clase N.º ${String(s.numero).padStart(2, "0")}) abierta automáticamente a su hora programada`);
  }
}

/* ══════════════ Reportes ══════════════ */
export async function reporteGrupo(grupoId: number) {
  const { data: g } = await sb.from("grupo").select("*").eq("id", grupoId).maybeSingle();
  if (!g) return error("Grupo no encontrado", 404);
  const pol = await politica();
  const { data: estudiantes } = await sb.from("estudiante").select("*").eq("grupo_id", grupoId).eq("activo", true)
    .order("apellido_paterno").order("nombres");
  const { data: sesiones } = await sb.from("sesion_clase").select("*").eq("grupo_id", grupoId).eq("estado", "Cerrada").order("inicio");
  const ids = (sesiones ?? []).map(s => s.id);
  const filas = await asistenciasDeSesiones(ids.length ? ids : [-1]);

  const porSesion = (sesiones ?? []).map(s => {
    const presentes = (filas ?? []).filter(f => f.sesion_id === s.id && COMPUTABLES.includes(f.estado)).length;
    return { id: s.id, fecha: s.inicio, tema: s.tema, presentes, total: (estudiantes ?? []).length, porcentaje: Math.round((presentes * 100 / Math.max(1, estudiantes?.length ?? 1)) * 100) / 100 };
  });
  const porEstudiante = (estudiantes ?? []).map(e => {
    const asist = (filas ?? []).filter(f => f.estudiante_id === e.id && COMPUTABLES.includes(f.estado)).length;
    const pct = sesiones?.length ? Math.round((asist * 100 / sesiones.length) * 100) / 100 : 0;
    return { id: e.id, nombre: [e.apellido_paterno, e.apellido_materno, e.nombres].filter(Boolean).join(" "), cedula: e.cedula, telefono: e.telefono ?? null, correo: e.correo ?? null, asistencias: asist, inasistencias: (sesiones?.length ?? 0) - asist, totalSesiones: sesiones?.length ?? 0, porcentaje: pct, elegible: (sesiones?.length ?? 0) > 0 && pct >= pol.umbral };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  const conDatos = porEstudiante.filter(x => x.totalSesiones > 0);
  return {
    grupo: { id: g.id, codigo: g.codigo, nombre: g.nombre },
    sesiones: porSesion, estudiantes: porEstudiante,
    resumen: {
      totalSesiones: sesiones?.length ?? 0,
      promedio: conDatos.length ? Math.round((conDatos.reduce((a, x) => a + x.porcentaje, 0) / conDatos.length) * 100) / 100 : 0,
      habilitados: conDatos.filter(x => x.elegible).length,
      enRiesgo: conDatos.filter(x => !x.elegible).length,
    },
  };
}

export async function historialEstudiante(estudianteId: number) {
  const { data: e } = await sb.from("estudiante").select("*, grupo:grupo_id(nombre)").eq("id", estudianteId).maybeSingle();
  if (!e) return error("Estudiante no encontrado", 404);
  const pol = await politica();
  const grupoId = e.grupo_id;
  const { data: sesiones } = grupoId
    ? await sb.from("sesion_clase").select("*").eq("grupo_id", grupoId).eq("estado", "Cerrada").order("inicio")
    : { data: [] };
  const ids = (sesiones ?? []).map(s => s.id);
  const filas = ids.length
    ? (await asistenciasDeSesiones(ids, "sesion_id, estudiante_id, fecha_registro, estado")).filter(f => f.estudiante_id === estudianteId)
    : [];
  const porSesion = new Map((filas ?? []).map(f => [f.sesion_id, f]));
  let acum = 0;
  const lista = (sesiones ?? []).map((s, i) => {
    const fila = porSesion.get(s.id);
    const estado = fila && COMPUTABLES.includes(fila.estado) ? "P" : "A";
    if (estado === "P") acum++;
    return { id: s.id, fecha: s.inicio, tema: s.tema, estado, hora: fila?.fecha_registro ?? null, porcentajeAcumulado: Math.round((acum * 100 / (i + 1)) * 100) / 100 };
  });
  const pct = sesiones?.length ? Math.round((acum * 100 / sesiones.length) * 100) / 100 : 0;
  return {
    id: e.id, nombre: nombreCompleto(e), cedula: e.cedula, grupo: (e.grupo as unknown as { nombre: string })?.nombre ?? "Sin asignar", grupoId,
    totalSesiones: sesiones?.length ?? 0, asistencias: acum, inasistencias: (sesiones?.length ?? 0) - acum, porcentaje: pct,
    elegible: (sesiones?.length ?? 0) > 0 && pct >= pol.umbral, sesiones: lista,
  };
}

export async function simulacion(estudianteId: number) {
  const c = await conteoEstudiante(estudianteId);
  const { umbral } = await politica();
  if (c.total === 0) return { mensaje: "Aún no hay sesiones cerradas: con la política actual, asiste desde la primera clase.", necesarias: 0, pct: 0 };
  if (c.elegible) return { mensaje: `Ya estás habilitado (${c.pct}% ≥ ${umbral}%). Mantén el ritmo.`, necesarias: 0, pct: c.pct };
  const necesarias = Math.max(0, Math.ceil((umbral * c.total - c.computo) / (100 - umbral)));
  const proyeccion = Math.round(((c.computo + necesarias) * 100 / (c.total + necesarias)) * 100) / 100;
  return { mensaje: `Necesitas asistir a las próximas ${necesarias} sesión(es) consecutiva(s) para alcanzar ${umbral}% (quedarías en ${proyeccion}%).`, necesarias, pct: c.pct };
}

/**
 * Asistencias de un conjunto de sesiones, consultadas por lotes de sesiones:
 * el REST de Supabase corta los resultados en 1000 filas y con muchos
 * estudiantes × muchas sesiones se pierden registros (aparecían como F).
 */
async function asistenciasDeSesiones<T = { sesion_id: number; estudiante_id: number; estado: string; fecha_registro?: string }>(idsSesion: number[], select = "sesion_id, estudiante_id, estado"): Promise<T[]> {
  const filas: T[] = [];
  for (let i = 0; i < idsSesion.length; i += 10) {
    const lote = idsSesion.slice(i, i + 10);
    const { data, error } = await sb.from("asistencia").select(select).in("sesion_id", lote.length ? lote : [-1]);
    if (error) throw new Error(error.message);
    filas.push(...((data ?? []) as T[]));
  }
  return filas;
}

/* ══════════════ Matriz de asistencia diaria (reportes) ══════════════ */
/**
 * Grilla de avance diario por estudiante para un grupo:
 * una columna por clase (P presente / F falta / «–» pendiente en la clase
 * abierta), agrupadas por semana (lunes a viernes) con % semanal y % total.
 */
export async function matrizAsistencia(grupoId: number) {
  const { data: grupo } = await sb.from("grupo").select("id, nombre, codigo").eq("id", grupoId).maybeSingle();
  if (!grupo) return error("Grupo no encontrado", 404);

  const p = await parametros();
  const zona = p.zona_horaria || "America/La_Paz";
  const claveLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(iso));

  const { data: sesionesRaw } = await sb.from("sesion_clase").select("id, numero, inicio, estado")
    .eq("grupo_id", grupoId).in("estado", ["Cerrada", "Abierta"]).order("inicio");
  const { data: estudiantesRaw } = await sb.from("estudiante").select("id, cedula, nombres, apellido_paterno, apellido_materno")
    .eq("grupo_id", grupoId).eq("activo", true)
    .order("apellido_paterno").order("nombres");
  const idsSesion = (sesionesRaw ?? []).map(s => s.id);
  const filas = idsSesion.length ? await asistenciasDeSesiones(idsSesion) : [];

  const estadoPor = new Map<string, string>();
  for (const f of filas) estadoPor.set(`${f.sesion_id}:${f.estudiante_id}`, f.estado);

  const DIAS = ["D", "L", "M", "X", "J", "V", "S"];
  const sesiones = (sesionesRaw ?? []).map(s => {
    const clave = claveLocal(s.inicio);
    const [y, m, d] = clave.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const lunes = new Date(Date.UTC(y, m - 1, d - ((dow + 6) % 7)));
    return {
      id: s.id, numero: s.numero,
      etiqueta: `${DIAS[dow]} ${clave.slice(8, 10)}/${clave.slice(5, 7)}`,
      abierta: s.estado === "Abierta",
      semana: lunes.toISOString().slice(0, 10),
    };
  });
  const semanasClave = [...new Set(sesiones.map(s => s.semana))].sort();
  const numeroSemana = new Map(semanasClave.map((k, i) => [k, i + 1]));

  const estudiantes = (estudiantesRaw ?? []).map(e => {
    const celdas = sesiones.map(s => {
      const est = estadoPor.get(`${s.id}:${e.id}`);
      if (est === undefined && s.abierta) return "–"; // clase abierta sin registro aún
      return est && est !== "Ausente" ? "P" : "F";
    });
    const pctSemana = semanasClave.map(k => {
      const idx = sesiones.map((s, i) => ({ s, i })).filter(x => x.s.semana === k).map(x => x.i);
      const p = idx.filter(i => celdas[i] === "P").length;
      return idx.length ? Math.round((p * 100) / idx.length) : null;
    });
    const presentes = celdas.filter(c => c === "P").length;
    return {
      id: e.id, cedula: e.cedula,
      nombre: [e.apellido_paterno, e.apellido_materno, e.nombres].filter(Boolean).join(" "),
      celdas, pctSemana,
      pctTotal: sesiones.length ? Math.round((presentes * 100) / sesiones.length) : 0,
    };
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));

  return {
    grupo,
    sesiones: sesiones.map(s => ({ ...s, semanaN: numeroSemana.get(s.semana) ?? 0 })),
    semanas: semanasClave.map((_, i) => i + 1),
    estudiantes,
  };
}

/* ══════════════ Tablero y paneles ══════════════ */
/**
 * Indicadores del día por grupo activo: sobre la sesión de hoy (la más
 * reciente del grupo), asistentes registrados, ausentes (total − presentes)
 * y % de asistencia del día. La fecha viene en la zona del instituto.
 */
export async function indicadoresHoy() {
  const p = await parametros();
  const zona = p.zona_horaria || "America/La_Paz";
  const claveHoy = new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());
  const [ay, am, ad] = claveHoy.split("-").map(Number);
  const claveManana = new Date(Date.UTC(ay, am - 1, ad + 1)).toISOString().slice(0, 10);
  const desde = utcDesdeHoraLocal(`${claveHoy}T00:00`, zona);
  const hasta = utcDesdeHoraLocal(`${claveManana}T00:00`, zona);

  const { data: grupos } = await sb.from("grupo").select("id, nombre, codigo").eq("estado", "Activo").order("id");
  const { data: sesiones } = await sb.from("sesion_clase").select("id, grupo_id, numero, estado")
    .in("estado", ["Abierta", "Programada", "Cerrada"])
    .gte("inicio", desde.toISOString()).lt("inicio", hasta.toISOString());
  const sesionPor = new Map<number, { id: number; numero: number; estado: string }>();
  for (const s of sesiones ?? []) sesionPor.set(s.grupo_id, { id: s.id, numero: s.numero, estado: s.estado });
  const ids = [...sesionPor.values()].map(s => s.id);
  const filas = ids.length ? await asistenciasDeSesiones(ids) : [];
  const presentesHoy = new Map<number, number>();
  for (const f of filas ?? []) if (f.estado !== "Ausente") presentesHoy.set(f.sesion_id, (presentesHoy.get(f.sesion_id) ?? 0) + 1);
  const { data: estudiantes } = await sb.from("estudiante").select("grupo_id").eq("activo", true);
  const totalPor = new Map<number, number>();
  for (const e of estudiantes ?? []) if (e.grupo_id) totalPor.set(e.grupo_id, (totalPor.get(e.grupo_id) ?? 0) + 1);

  return {
    fecha: new Intl.DateTimeFormat("es", {
      timeZone: zona, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
    }).format(new Date()),
    grupos: (grupos ?? []).map(g => {
      const total = totalPor.get(g.id) ?? 0;
      const s = sesionPor.get(g.id) ?? null;
      const asistentes = s ? (presentesHoy.get(s.id) ?? 0) : 0;
      const ausentes = s ? Math.max(total - asistentes, 0) : 0;
      const pct = s && total ? Math.round((asistentes * 100) / total) : 0;
      return { ...g, total, sesion: s, asistentes, ausentes, pct };
    }),
  };
}

/**
 * Datos para el informe semanal del docente (formato INFORME DE ACTIVIDADES
 * ACADÉMICAS SEMANALES): consolidados de la semana N del periodo por grupo —
 * sesiones por día, presentes/ausentes con nombres, % diario y semanal, PROM
 * de asistentes y detalle P/F por estudiante. Los temas y actividades quedan
 * como campos vacíos para completar.
 */
/** Informe de la semana N del periodo (lunes a viernes de esa semana). */
export async function informeSemanal(semana: number) {
  const pol = await politica();
  const [iy, im, id] = pol.periodoInicio.split("-").map(Number);
  const desdeKey = new Date(Date.UTC(iy, im - 1, id + 7 * (semana - 1))).toISOString().slice(0, 10);
  const hastaKey = new Date(Date.UTC(iy, im - 1, id + 7 * (semana - 1) + 4)).toISOString().slice(0, 10);
  return informeRango(desdeKey, hastaKey, `SEMANA Nº${semana}`);
}

/** Informe de asistencias para un rango de fechas arbitrario (inclusive). */
export async function informeRango(desdeKey: string, hastaKey: string, etiquetaInforme?: string) {
  const p = await parametros();
  const zona = p.zona_horaria || "America/La_Paz";
  const desde = utcDesdeHoraLocal(`${desdeKey}T00:00`, zona);
  const hasta = utcDesdeHoraLocal(`${claveSiguiente(hastaKey)}T00:00`, zona);

  const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const fmtFecha = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return `${String(d).padStart(2, "0")} de ${MESES[m - 1]} de ${y}`;
  };
  const hora = (iso: string) => new Intl.DateTimeFormat("es", { timeZone: zona, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));

  const MED = [[/grupo\s*2/i, "MED-M02"], [/grupo\s*3/i, "MED-M03"], [/grupo\s*4/i, "MED-M04"]] as const;

  const { data: grupos } = await sb.from("grupo").select("id, nombre, codigo").eq("estado", "Activo").order("id");
  const { data: sesionesRaw } = await sb.from("sesion_clase").select("id, grupo_id, numero, tema, inicio, cierre_previsto, estado")
    .in("estado", ["Cerrada", "Abierta"]).gte("inicio", desde.toISOString()).lt("inicio", hasta.toISOString()).order("inicio");
  const { data: estudiantesRaw } = await sb.from("estudiante").select("*")
    .eq("activo", true).order("apellido_paterno").order("nombres");

  const gruposOut = [];
  for (const g of grupos ?? []) {
    const med = MED.find(([re]) => re.test(g.nombre));
    if (!med) continue; // grupos de prueba fuera del informe
    const del = (sesionesRaw ?? []).filter(s => s.grupo_id === g.id);
    const delIds = del.map(s => s.id);
    const asist = delIds.length ? await asistenciasDeSesiones(delIds) : [];
    const total = (estudiantesRaw ?? []).filter(e => e.grupo_id === g.id).length;

    const sesPorFecha = new Map<string, number>();
    for (const s of del) sesPorFecha.set(claveFecha(s.inicio, zona), s.id);
    const sesionesDia = del.map(s => {
      const presentes = asist.filter(a => a.sesion_id === s.id && a.estado !== "Ausente");
      const ausentes = (estudiantesRaw ?? []).filter(e => e.grupo_id === g.id && !presentes.some(x => x.estudiante_id === e.id));
      return {
        fecha: claveFecha(s.inicio, zona),
        dia: DIAS[new Date(s.inicio).getUTCDay()],
        horaInicio: hora(s.inicio),
        horaFin: hora(s.cierre_previsto ?? s.inicio),
        estado: s.estado,
        presentes: presentes.length,
        ausentes: ausentes.length,
        ausentesNombres: ausentes.map(a2 => nombreCompleto(a2)),
        pctDia: total ? Math.round((presentes.length * 100) / total) : 0,
      };
    });
    const promP = sesionesDia.length ? sesionesDia.reduce((s2, x) => s2 + x.presentes, 0) / sesionesDia.length : 0;
    const pctSemana = total ? Math.round((promP * 100) / total) : 0;

    const filasEst = (estudiantesRaw ?? []).filter(e => e.grupo_id === g.id).map(e => {
      const valores = sesionesDia.map(x => {
        const sid = sesPorFecha.get(x.fecha);
        const f = sid ? asist.find(a2 => a2.sesion_id === sid && a2.estudiante_id === e.id) : undefined;
        return f && f.estado !== "Ausente" ? "P" : "F";
      });
      const pCount = valores.filter(v => v === "P").length;
      return { cedula: e.cedula, nombre: [e.apellido_paterno, e.apellido_materno, e.nombres].filter(Boolean).join(" "), valores, pct: sesionesDia.length ? Math.round((pCount * 100) / sesionesDia.length) : 0 };
    }).sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));

    gruposOut.push({
      grupoMed: med[1],
      nombreBaseDatos: g.nombre,
      codigoBaseDatos: g.codigo,
      horario: sesionesDia.length ? `${sesionesDia[0].horaInicio} – ${sesionesDia[0].horaFin}` : null,
      estudiantesRegistrados: total,
      asistenciaSemanaPct: pctSemana,
      promedioAsistentesPorClase: Math.round(promP),
      temasYSubtemas: "",
      actividadesYObservaciones: "",
      sesiones: sesionesDia,
      estudiantes: filasEst,
    });
  }

  const MESES_T = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const [dy, dm, dd] = desdeKey.split("-").map(Number);
  const [hy, hm, hd] = hastaKey.split("-").map(Number);
  return {
    curso: "CURSO PREUNIVERSITARIO SEMIPRESENCIAL - ADMISIÓN 2027",
    docente: "NANCY AGUILAR PELÁEZ",
    asignatura: "MATEMÁTICAS",
    numeroInforme: etiquetaInforme ?? `Del ${desdeKey.slice(8, 10)}/${desdeKey.slice(5, 7)} al ${hastaKey.slice(8, 10)}/${hastaKey.slice(5, 7)}`,
    fechaDesde: desdeKey,
    fechaHasta: hastaKey,
    periodoTexto: dd === 1
      ? `Del ${dd} de ${MESES_T[dm - 1]} al ${hd} de ${MESES_T[hm - 1]} de ${hy}`
      : `Del ${String(dd).padStart(2, "0")} de ${MESES_T[dm - 1]} al ${String(hd).padStart(2, "0")} de ${MESES_T[hm - 1]} de ${hy}`,
    fechaEntrega: `${String(hd).padStart(2, "0")}/${String(hm).padStart(2, "0")}/${hy}`,
    numeroTemasAvanzados: null,
    enlaces: {
      classroom: {
        "MED-M02": "https://classroom.google.com/c/ODk4MzIwMTQ2OTIx?cjc=36jobhqn",
        "MED-M03": "https://classroom.google.com/c/ODgzMzMxNTg2ODk5?cjc=dacloo27",
        "MED-M04": "https://classroom.google.com/c/ODgzMzMzNDUzNTgx?cjc=pdlkbplq",
      },
      meet: {
        "MED-M02": "http://meet.google.com/jee-danq-mno",
        "MED-M03": "http://meet.google.com/zjw-kwvq-ywj",
        "MED-M04": "http://meet.google.com/trh-eqqv-xrq",
      },
    },
    grupos: gruposOut,
  };
}

function claveSiguiente(clave: string) {
  const [y, m, d] = clave.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
function claveFecha(iso: string, zona: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(iso));
}

export async function tablero() {
  const pol = await politica();
  const { data: estudiantes } = await sb.from("estudiante").select("*").eq("activo", true);
  const { data: grupos } = await sb.from("grupo").select("*").eq("estado", "Activo");
  const { data: sesiones } = await sb.from("sesion_clase").select("id, grupo_id").eq("estado", "Cerrada");
  const ids = (sesiones ?? []).map(s => s.id);
  const filas = ids.length ? await asistenciasDeSesiones(ids) : [];
  const sesionGrupo = new Map((sesiones ?? []).map(s => [s.id, s.grupo_id]));

  const ranking = (estudiantes ?? []).map(e => {
    const propias = (filas ?? []).filter(f => f.estudiante_id === e.id && sesionGrupo.has(f.sesion_id));
    const computo = propias.filter(f => COMPUTABLES.includes(f.estado)).length;
    return { id: e.id, nombre: nombreCompleto(e), cedula: e.cedula, grupoId: e.grupo_id, faltas: propias.length - computo, pct: propias.length ? Math.round((computo * 100 / propias.length) * 100) / 100 : 0, validas: propias.length };
  });
  const conDatos = ranking.filter(r => r.validas > 0);
  const porGrupo = (grupos ?? []).map(g => {
    const del = conDatos.filter(r => r.grupoId === g.id);
    return { id: g.id, codigo: g.codigo, nombre: g.nombre, sesiones: ids.filter(i => sesionGrupo.get(i) === g.id).length, estudiantes: (estudiantes ?? []).filter(e => e.grupo_id === g.id).length, promedio: del.length ? Math.round((del.reduce((a, x) => a + x.pct, 0) / del.length) * 100) / 100 : 0 };
  });
  const { count: alertasPend } = await sb.from("alerta").select("id", { count: "exact", head: true }).eq("leida", false);
  const { count: justPend } = await sb.from("auditoria").select("id", { count: "exact", head: true }).limit(0);

  return {
    totales: {
      estudiantes: estudiantes?.length ?? 0, grupos: grupos?.length ?? 0,
      clasesRealizadas: ids.length,
      asistencias: (filas ?? []).filter(f => COMPUTABLES.includes(f.estado)).length,
      inasistencias: (filas ?? []).length - (filas ?? []).filter(f => COMPUTABLES.includes(f.estado)).length,
      promedioGeneral: conDatos.length ? Math.round((conDatos.reduce((a, x) => a + x.pct, 0) / conDatos.length) * 100) / 100 : 0,
      habilitados: conDatos.filter(r => r.pct >= pol.umbral).length,
      noHabilitados: conDatos.filter(r => r.pct < pol.umbral).length,
      alertasPendientes: alertasPend ?? 0,
      justificacionesPendientes: 0,
    },
    porGrupo,
    topInasistencias: conDatos.filter(r => r.faltas > 0).sort((a, b) => b.faltas - a.faltas).slice(0, 5)
      .map(r => ({ nombre: r.nombre, cedula: r.cedula, faltas: r.faltas, porcentaje: r.pct })),
    mejores: conDatos.sort((a, b) => b.pct - a.pct).slice(0, 5)
      .map(r => ({ nombre: r.nombre, cedula: r.cedula, porcentaje: r.pct })),
  };
}

export async function panelDe(estudianteId: number) {
  await sincronizarSesiones(); // abre/cierra sesiones según horario programado
  const { data: e } = await sb.from("estudiante").select("*, grupo:grupo_id(nombre)").eq("id", estudianteId).maybeSingle();
  if (!e) return error("Estudiante no encontrado", 404);
  const historial = await historialEstudiante(estudianteId) as unknown as Record<string, unknown> & { porcentaje: number };
  const sim = await simulacion(estudianteId);
  const calendario = await construirCalendario(e.grupo_id, estudianteId);

  let hoy: Record<string, unknown> = { registrada: false, estado: null, sesionAbierta: false, cerrada: false, codigo: null, inicio: null, fin: null, enlaceVirtual: null };
  let proxima: Record<string, unknown> | null = null;
  if (e.grupo_id) {
    const p = await parametros();
    const zona = p.zona_horaria || "America/La_Paz";
    const anticipacion = num(p.MinAnticipacion, 20);
    // El día «hoy» se calcula en la zona del instituto, no en la del servidor:
    // en un despliegue UTC (Vercel), una clase programada de noche en Bolivia
    // caería en el día UTC siguiente y el portal la daría por inexistente.
    const claveHoy = new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());
    const [ay, am, ad] = claveHoy.split("-").map(Number);
    const claveManana = new Date(Date.UTC(ay, am - 1, ad + 1)).toISOString().slice(0, 10);
    const desde = utcDesdeHoraLocal(`${claveHoy}T00:00`, zona);
    const hasta = utcDesdeHoraLocal(`${claveManana}T00:00`, zona);
    const { data: sh } = await sb.from("sesion_clase").select("*").eq("grupo_id", e.grupo_id)
      .neq("estado", "Cancelada").gte("inicio", desde.toISOString()).lt("inicio", hasta.toISOString())
      .order("inicio", { ascending: false }).limit(1).maybeSingle();
    if (sh) {
      const { data: reg } = await sb.from("asistencia").select("estado, fecha_registro").eq("sesion_id", sh.id).eq("estudiante_id", estudianteId).maybeSingle();
      const enVentana = (sh.estado === "Abierta" || sh.estado === "Programada")
        && Date.now() >= new Date(sh.inicio).getTime() - anticipacion * 60000
        && (!sh.cierre_previsto || Date.now() <= new Date(sh.cierre_previsto).getTime());
      hoy = {
        registrada: !!reg && reg.estado !== "Ausente", estado: reg?.estado ?? null, horaRegistro: reg?.fecha_registro ?? null,
        sesionAbierta: enVentana, cerrada: sh.estado === "Cerrada",
        codigo: sh.codigo, tema: sh.tema, sesionId: sh.id, inicio: sh.inicio, fin: sh.cierre_previsto,
        enlaceVirtual: sh.enlace_virtual ?? null,
      };
    }
    // Sin clase hoy: informar la próxima sesión programada (con su enlace virtual).
    if (!sh) {
      const { data: sp } = await sb.from("sesion_clase").select("numero, tema, inicio, enlace_virtual").eq("grupo_id", e.grupo_id)
        .eq("estado", "Programada").gt("inicio", new Date().toISOString()).order("inicio").limit(1).maybeSingle();
      if (sp) proxima = { numero: sp.numero, tema: sp.tema, inicio: sp.inicio, enlaceVirtual: sp.enlace_virtual ?? null };
    }
  }
  return {
    datos: { id: e.id, nombre: nombreCompleto(e), cedula: e.cedula, correo: e.correo, telefono: e.telefono,
      grupo: (e.grupo as unknown as { nombre: string })?.nombre ?? "Sin asignar", grupoId: e.grupo_id, token: e.token },
    historial, simulacion: sim, sesionAbierta: null, hoy, proxima, calendario,
  };
}

export async function panelPorToken(token: string) {
  const { data: e } = await sb.from("estudiante").select("id").eq("token", token).eq("activo", true).maybeSingle();
  if (!e) return error("Enlace no válido", 404);
  return panelDe(e.id);
}

export async function construirCalendario(grupoId: number | null, estudianteId: number | null) {
  const pol = await politica();
  const p = await parametros();
  const zona = p.zona_horaria || "America/La_Paz";

  // Fechas puras (YYYY-MM-DD) sin depender de la zona horaria del servidor:
  // el "hoy" y las fechas de clase se calculan en la zona del instituto.
  const claveHoy = new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date());
  const claveLocal = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(iso));

  const estados = new Map<string, string>();
  let clasesRealizadas = 0;
  if (grupoId) {
    const { data: sesiones } = await sb.from("sesion_clase").select("id, inicio").eq("grupo_id", grupoId).eq("estado", "Cerrada");
    clasesRealizadas = sesiones?.length ?? 0;
    // Sesiones aún sin cerrar: un registro temprano se refleja en el calendario
    // sin esperar el cierre del docente (sin «Ausente» por defecto).
    const { data: enCurso } = await sb.from("sesion_clase").select("id, inicio").eq("grupo_id", grupoId).in("estado", ["Programada", "Abierta"]);
    const ids = [...(sesiones ?? []), ...(enCurso ?? [])].map(s => s.id);
    const mias = new Map<number, string>();
    if (estudianteId && ids.length) {
      const { data: filas } = await sb.from("asistencia").select("sesion_id, estado").eq("estudiante_id", estudianteId).in("sesion_id", ids);
      for (const f of filas ?? []) mias.set(f.sesion_id, f.estado);
    }
    for (const s of sesiones ?? [])
      estados.set(claveLocal(s.inicio), mias.get(s.id) ?? "Ausente");
    for (const s of enCurso ?? []) {
      const est = mias.get(s.id);
      const clave = claveLocal(s.inicio);
      if (est && est !== "Ausente" && !estados.has(clave)) estados.set(clave, "Presente");
    }
  }

  const dias: { fecha: string; pasado: boolean; esHoy: boolean; finDe: boolean; fuera: boolean; examen: string | null; estado: string | null }[] = [];
  let previstas = 0, diasClase = 0;
  const [iy, im, id] = pol.periodoInicio.split("-").map(Number);
  const [fy, fm, fd] = pol.periodoFin.split("-").map(Number);
  let cursor = Date.UTC(iy, im - 1, id);
  const finUTC = Date.UTC(fy, fm - 1, fd);
  while (cursor <= finUTC) {
    const d = new Date(cursor);
    const clave = d.toISOString().slice(0, 10);
    const diaSemana = d.getUTCDay(); // 0 domingo … 6 sábado
    const finDe = diaSemana === 0 || diaSemana === 6;
    if (!finDe) { if (clave < claveHoy) previstas++; diasClase++; }
    dias.push({
      fecha: clave, pasado: clave < claveHoy, esHoy: clave === claveHoy, finDe, fuera: false,
      examen: clave === pol.examen1 ? "1er examen de evaluación"
        : clave === pol.examen2 ? "2da evaluación" : null,
      estado: finDe ? null : estados.get(clave) ?? null,
    });
    cursor += 86400000;
  }
  return { inicio: pol.periodoInicio, fin: pol.periodoFin, examen1: pol.examen1, examen2: pol.examen2, clasesRealizadas, clasesPrevistas: previstas, totalDiasClase: diasClase, dias };
}

/* ══════════════ Sistema ══════════════ */
export async function listarParametros() {
  const { data } = await sb.from("parametro").select("*").order("clave");
  return data ?? [];
}
export async function guardarParametros(lista: { clave: string; valor: string }[]) {
  const permitidas = new Set(["UmbralHabilitacion", "InasistenciasConsecutivasAlerta", "InasistenciasTotalesAlerta",
    "MargenProximoLimite", "PeriodoInicio", "PeriodoFin", "Examen1Fecha", "Examen2Fecha", "autenticacion_sistema", "zona_horaria", "MinAnticipacion"]);
  for (const p of lista) {
    if (!permitidas.has(p.clave)) continue;
    await sb.from("parametro").update({ valor: p.valor.trim() }).eq("clave", p.clave);
  }
  await auditar("admin", "CambiarParametros", lista.map(d => `${d.clave}=${d.valor}`).join("; "));
  return { ok: true };
}
export async function listarAuditoria() {
  const { data } = await sb.from("auditoria").select("*").order("fecha", { ascending: false }).limit(200);
  return data ?? [];
}
export async function listarAlertas() {
  const { data } = await sb.from("alerta").select("*").order("fecha", { ascending: false }).limit(150);
  return data ?? [];
}

/* ══════════════ Registro público (formulario de acceso) ══════════════ */
export async function registrarEstudiante(p: {
  cedula: string; nombres: string; apellidoPaterno: string; apellidoMaterno: string;
  telefono?: string; correo?: string;
}) {
  const cedula = p.cedula.trim();
  if (cedula.length < 5) return error("La cédula es obligatoria");
  if (!p.nombres?.trim()) return error("El nombre es obligatorio");
  if (!p.apellidoMaterno?.trim()) return error("El apellido materno es obligatorio");
  const { data: dup } = await sb.from("estudiante").select("id").eq("cedula", cedula).maybeSingle();
  if (dup) return error(`Ya existe un estudiante con la cédula ${cedula}`, 409);

  const { data, err } = await insertar("estudiante", {
    cedula, nombres: p.nombres.trim(),
    apellido_paterno: p.apellidoPaterno?.trim() || "",
    apellido_materno: p.apellidoMaterno.trim(),
    apellidos_nombres: [p.nombres?.trim(), p.apellidoPaterno?.trim(), p.apellidoMaterno.trim()].filter(Boolean).join(" "),
    telefono: p.telefono?.trim() || null, correo: p.correo?.trim() || null,
    grupo_id: null, activo: true, origen: "Autoregistro",
  });
  if (err) return error(err);
  await auditar("registro-publico", "RegistrarEstudiante",
    `${[p.nombres, p.apellidoPaterno, p.apellidoMaterno].filter(Boolean).join(" ")} (${cedula}) registrado sin grupo`);
  return { estudiante: data, mensaje: "Sus datos fueron registrados satisfactoriamente. Su grupo se asignará automáticamente cuando registre asistencia con el QR de la clase." };
}

export async function estudiantePorToken(token: string) {
  const { data } = await sb.from("estudiante").select("*").eq("token", token).eq("activo", true).maybeSingle();
  return data;
}

/* ══════════════ Cuentas de estudiante (Supabase Auth) ══════════════ */

/** Usuario de Supabase Auth de la sesión actual (o null). */
export async function usuarioActual() {
  const supabase = await supabaseAuth();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/** Ficha de estudiante vinculada a la sesión actual (o null si no hay sesión o vinculación). */
export async function estudianteAutenticado(): Promise<Estudiante | null> {
  const user = await usuarioActual();
  if (!user) return null;
  const { data } = await sb.from("estudiante").select("*").eq("user_id", user.id).maybeSingle();
  return data ?? null;
}

/** Busca la ficha por carnet (cédula) para el paso de vinculación — sin asociar nada. */
export async function buscarFichaPorCedula(cedula: string) {
  const ci = cedula.trim();
  if (ci.length < 5) return error("Ingresa tu número de carnet (cédula)");
  const { data: ficha } = await sb.from("estudiante").select("*").eq("cedula", ci).eq("activo", true).maybeSingle();
  if (!ficha) return error("Ese carnet no está en la base de datos. Si te registraste recién, espera a que tu docente cargue la lista o regístrate en /acceso.", 404);
  if (ficha.user_id) return error("Ese carnet ya tiene una cuenta asociada. Inicia sesión con esa cuenta.", 409);
  const { data: g } = ficha.grupo_id ? await sb.from("grupo").select("nombre").eq("id", ficha.grupo_id).maybeSingle() : { data: null };
  return {
    cedula: ficha.cedula, nombre: nombreCompleto(ficha),
    grupo: g?.nombre ?? "Sin grupo asignado", carrera: ficha.carrera, origen: ficha.origen,
  };
}

/** Asocia la cuenta autenticada con la ficha indicada por carnet. */
export async function vincularEstudiante(p: { userId: string; email?: string; cedula: string }) {
  const ci = p.cedula.trim();
  if (ci.length < 5) return error("Ingresa tu número de carnet (cédula)");
  const { data: ficha } = await sb.from("estudiante").select("*").eq("cedula", ci).eq("activo", true).maybeSingle();
  if (!ficha) return error("Ese carnet no está en la base de datos. Contacta a tu docente.", 404);
  if (ficha.user_id && ficha.user_id !== p.userId) return error("Ese carnet ya está asociado a otra cuenta", 409);
  const upd: Record<string, unknown> = { user_id: p.userId };
  if (!ficha.correo && p.email) upd.correo = p.email;
  const { error: err } = await sb.from("estudiante").update(upd).eq("id", ficha.id);
  if (err) return error(err.message);
  await auditar("estudiante", "VincularCuenta", `${nombreCompleto(ficha)} (${ficha.cedula}) asoció su cuenta de acceso`);
  return { ok: true, estudiante: ficha };
}

/** Intenta vincular por coincidencia de correo (login con Google / confirmación por email). */
export async function autoVincularPorCorreo(userId: string, correo?: string | null) {
  if (!correo) return false;
  const { data: ficha } = await sb.from("estudiante").select("id")
    .ilike("correo", correo).is("user_id", null).eq("activo", true).limit(1).maybeSingle();
  if (!ficha) return false;
  const { error: err } = await sb.from("estudiante").update({ user_id: userId }).eq("id", ficha.id);
  if (err) return false;
  await auditar("estudiante", "VincularCuenta", `Cuenta vinculada automáticamente por correo (${correo})`);
  return true;
}

/**
 * Actualiza el perfil desde el portal del estudiante.
 * Ficha de la lista oficial (origen 'Excel'): solo celular y correo.
 * Autoregistro: además nombres y apellidos. Nunca cédula, grupo ni carrera.
 */
export async function actualizarPerfil(p: { userId: string; datos: Record<string, string> }) {
  const { data: ficha } = await sb.from("estudiante").select("*").eq("user_id", p.userId).maybeSingle();
  if (!ficha) return error("Tu cuenta aún no está vinculada a una ficha de estudiante", 409);

  const pedidos = Object.keys(p.datos);
  const permitidos = ficha.origen === "Excel" ? ["telefono", "correo"] : ["nombres", "apellidoPaterno", "apellidoMaterno", "telefono", "correo"];
  if (pedidos.some(k => !permitidos.includes(k)))
    return error(ficha.origen === "Excel"
      ? "Tu ficha proviene de la lista oficial: solo puedes modificar tu celular y tu correo"
      : "No tienes permiso para modificar esos campos", 403);

  const upd: Record<string, unknown> = {};
  if ("telefono" in p.datos) {
    const tel = p.datos.telefono.replace(/\D/g, "");
    if (tel && tel.length < 7) return error("El celular debe tener al menos 7 dígitos");
    upd.telefono = tel || null;
  }
  if ("correo" in p.datos) {
    const correo = p.datos.correo.trim();
    if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) return error("Correo electrónico no válido");
    upd.correo = correo || null;
  }
  if ("nombres" in p.datos) {
    if (!p.datos.nombres.trim()) return error("El nombre es obligatorio");
    upd.nombres = p.datos.nombres.trim();
  }
  if ("apellidoPaterno" in p.datos) upd.apellido_paterno = p.datos.apellidoPaterno.trim();
  if ("apellidoMaterno" in p.datos) upd.apellido_materno = p.datos.apellidoMaterno.trim() || null;

  if (!Object.keys(upd).length) return { ok: true };
  const { error: err } = await sb.from("estudiante").update(upd).eq("id", ficha.id);
  if (err) return error(err.message);
  await auditar("estudiante", "ActualizarPerfil", `${nombreCompleto(ficha)} (${ficha.cedula}) actualizó: ${pedidos.join(", ")}`);
  return { ok: true };
}

/* ══════════════ Importación de la lista oficial (Excel) ══════════════ */

/** Divide "Paterno Materno Nombres..." en campos separados. */
export function dividirNombreCompleto(texto: string) {
  const tok = texto.trim().split(/\s+/);
  if (tok.length === 1) return { nombres: tok[0], paterno: "", materno: null };
  if (tok.length === 2) return { nombres: tok[1], paterno: tok[0], materno: null };
  return { nombres: tok.slice(2).join(" "), paterno: tok[0], materno: tok[1] };
}

/**
 * Crea/actualiza grupos y estudiantes desde la lista oficial.
 * Los grupos conservan el nombre del Excel; los estudiantes se emparejan por CI:
 * los existentes se completan con la lista oficial y quedan con origen 'Excel'
 * (bloqueados salvo celular y correo). El celular/correo del Excel solo
 * sobrescribe si el campo estaba vacío, para no pisar ediciones del estudiante.
 */
export async function importarDesdeExcel(filas: FilaExcel[]): Promise<ResumenImportacion> {
  const resumen: ResumenImportacion = { gruposCreados: 0, gruposExistentes: 0, estudiantesCreados: 0, estudiantesActualizados: 0, filasOmitidas: 0, errores: [] };

  const gruposId = new Map<string, number>();
  for (const nombreGrupo of [...new Set(filas.map(f => f.grupo).filter(Boolean))]) {
    const { data: existente } = await sb.from("grupo").select("id").eq("nombre", nombreGrupo).maybeSingle();
    if (existente) { gruposId.set(nombreGrupo, existente.id); resumen.gruposExistentes++; continue; }
    const m = nombreGrupo.match(/Grupo\s*(\d+)/i);
    let codigo = m ? `PREU2027-G${m[1]}` : `G-${codigoAleatorio()}`;
    while ((await sb.from("grupo").select("id").eq("codigo", codigo).maybeSingle()).data) codigo = `G-${codigoAleatorio()}`;
    const { data: g, err } = await insertar("grupo", { codigo, nombre: nombreGrupo, descripcion: "Importado de la lista oficial", estado: "Activo" });
    if (err || !g) { resumen.errores.push(`Grupo «${nombreGrupo}»: ${err ?? "sin datos"}`); continue; }
    gruposId.set(nombreGrupo, (g as unknown as { id: number }).id);
    resumen.gruposCreados++;
  }

  for (const f of filas) {
    const ci = f.ci.trim();
    if (!ci || !f.apellidosNombres?.trim()) { resumen.filasOmitidas++; continue; }
    const { nombres, paterno, materno } = dividirNombreCompleto(f.apellidosNombres);
    const grupo_id = gruposId.get(f.grupo) ?? null;

    const { data: ficha } = await sb.from("estudiante").select("*").eq("cedula", ci).maybeSingle();
    if (ficha) {
      const upd: Record<string, unknown> = {
        apellidos_nombres: f.apellidosNombres.trim(), nombres, apellido_paterno: paterno,
        apellido_materno: materno, origen: "Excel",
      };
      if (f.carrera?.trim()) upd.carrera = f.carrera.trim();
      if (grupo_id) upd.grupo_id = grupo_id;
      if (!(ficha.telefono ?? "").trim() && f.celular?.trim()) upd.telefono = f.celular.trim();
      if (!(ficha.correo ?? "").trim() && f.correo?.trim()) upd.correo = f.correo.trim();
      const { error: err } = await sb.from("estudiante").update(upd).eq("id", ficha.id);
      if (err) resumen.errores.push(`CI ${ci}: ${err.message}`);
      else resumen.estudiantesActualizados++;
    } else {
      const { error: err } = await sb.from("estudiante").insert({
        cedula: ci, nombres, apellido_paterno: paterno, apellido_materno: materno,
        apellidos_nombres: f.apellidosNombres.trim(),
        telefono: f.celular?.trim() || null, correo: f.correo?.trim() || null,
        carrera: f.carrera?.trim() || null, grupo_id, activo: true, origen: "Excel",
      });
      if (err) resumen.errores.push(`CI ${ci}: ${err.message}`);
      else resumen.estudiantesCreados++;
    }
  }

  await auditar("admin", "ImportarListaExcel",
    `Grupos +${resumen.gruposCreados} (= ${resumen.gruposExistentes}); estudiantes +${resumen.estudiantesCreados} / act. ${resumen.estudiantesActualizados}; omitidas ${resumen.filasOmitidas}; errores ${resumen.errores.length}`);
  return resumen;
}
