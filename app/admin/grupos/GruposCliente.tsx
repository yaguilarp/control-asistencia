"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import type { Grupo } from "@/lib/datos";
import {
  accionAbrirSesion, accionAsignarGrupo, accionCancelarSesion, accionCerrarGrupo,
  accionCrearEstudiante, accionCrearGrupo, accionEditarEstudiante, accionEditarGrupo,
  accionEliminarGrupo, accionProgramarSesion,
} from "@/lib/acciones";
import { fechaHoraLocal, ZONA_INSTITUTO } from "@/lib/tiempo";

type GrupoConConteo = Grupo & { estudiantes: number; sesiones: number; sesionesCerradas: number; sesionAbiertaId: number | null };
type EstudianteFila = { id: number; nombre: string; nombres: string; cedula: string; porcentaje: number; totalSesiones: number; asistencias: number; elegible: boolean; correo: string | null; telefono: string | null; carrera: string | null; origen: string; apellido_paterno: string; apellido_materno: string | null; grupo_id: number | null };
type SesionFila = { id: number; numero: number; codigo: string; tema: string | null; inicio: string; estado: string; presentes: number; enlace_virtual: string | null };
type SinGrupo = { id: number; nombre: string; cedula: string };

export default function GruposCliente({
  grupos, cargarEstudiantes, cargarSesiones, cargarSinGrupo, zona = ZONA_INSTITUTO,
}: {
  grupos: GrupoConConteo[];
  cargarEstudiantes: (grupoId: number) => Promise<EstudianteFila[]>;
  cargarSesiones: (grupoId: number) => Promise<SesionFila[]>;
  cargarSinGrupo: () => Promise<SinGrupo[]>;
  zona?: string;
}) {
  const fmt = (iso: string) => fechaHoraLocal(iso, zona);
  const [seleccion, setSeleccion] = useState<number | null>(grupos[0]?.id ?? null);
  const [estudiantes, setEstudiantes] = useState<EstudianteFila[]>([]);
  const [sesiones, setSesiones] = useState<SesionFila[]>([]);
  const [aviso, setAviso] = useState<{ texto: string; tipo: string } | null>(null);
  const [modal, setModal] = useState<string | null>(null); // programar | editar | qr | singrupo | editar-estudiante | nuevo-estudiante
  const [editarE, setEditarE] = useState<EstudianteFila | null>(null);
  // Datos del formulario de programación: se conservan si la validación falla.
  const [prog, setProg] = useState({ tema: "", fecha: "", hora: "", duracion: "90", enlace: "" });
  const progSet = (k: keyof typeof prog) => (ev: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setProg(prev => ({ ...prev, [k]: ev.target.value }));
  const [qrImagen, setQrImagen] = useState<string | null>(null);
  const [sinGrupoLista, setSinGrupoLista] = useState<SinGrupo[]>([]);
  const [asignarA, setAsignarA] = useState<number | null>(null);
  const [cargandoSes, setCargandoSes] = useState(false);
  const [cargandoEst, setCargandoEst] = useState(false);
  // Acordeón de estudiantes: minimizado por defecto, la lista se carga al abrir.
  const [verEstudiantes, setVerEstudiantes] = useState(false);
  const estCargadasDe = useRef<number | null>(null);
  const cargaActual = useRef(0);
  const cargaEst = useRef(0);
  const autoCargado = useRef(false);

  const grupo = grupos.find(g => g.id === seleccion) ?? null;
  const totalEst = grupos.find(g => g.id === seleccion)?.estudiantes ?? 0;

  // Día de cada fecha en la zona del instituto (para marcar la sesión de hoy).
  const claveDia = new Intl.DateTimeFormat("en-CA", { timeZone: zona });
  const hoyKey = claveDia.format(new Date());
  const esHoy = (iso: string) => claveDia.format(new Date(iso)) === hoyKey;

  // La selección por defecto carga sus listas al abrir la página.
  useEffect(() => {
    if (autoCargado.current || !seleccion) return;
    autoCargado.current = true;
    seleccionar(seleccion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seleccion]);

  function avisar(texto: string, tipo = "") { setAviso({ texto, tipo }); setTimeout(() => setAviso(null), 4500); }
  function manejar(r: Record<string, unknown> | null | undefined): boolean {
    if (!r || r.error) { avisar(String(r?.error ?? "Error inesperado"), "err"); return false; }
    avisar(typeof r.mensaje === "string" ? r.mensaje : "Operación realizada", "ok");
    return true;
  }

  async function seleccionar(id: number) {
    const token = ++cargaActual.current;
    setSeleccion(id);
    // La lista de estudiantes se carga solo al abrir el acordeón.
    setVerEstudiantes(false);
    setEstudiantes([]);
    estCargadasDe.current = null;
    setCargandoSes(true);
    try {
      const ses = await cargarSesiones(id);
      if (token !== cargaActual.current) return; // otra selección llegó primero
      setSesiones(ses);
    } finally {
      if (token === cargaActual.current) setCargandoSes(false);
    }
  }

  /** Carga (o recarga) la lista de estudiantes del grupo. */
  async function cargarListaEstudiantes(id: number) {
    const token = ++cargaEst.current;
    setCargandoEst(true);
    try {
      const ests = await cargarEstudiantes(id);
      if (token !== cargaEst.current) return;
      setEstudiantes(ests);
      estCargadasDe.current = id;
    } finally {
      if (token === cargaEst.current) setCargandoEst(false);
    }
  }

  /** Alterna el acordeón: la carga pesada ocurre solo la primera vez que se abre. */
  function alternarEstudiantes() {
    if (!grupo) return;
    if (verEstudiantes) { setVerEstudiantes(false); return; }
    setVerEstudiantes(true);
    if (estCargadasDe.current !== grupo.id) cargarListaEstudiantes(grupo.id);
  }

  async function abrirModalQr() {
    if (!grupo) return;
    const url = `${window.location.origin}/g/${grupo.codigo}`;
    setQrImagen(await QRCode.toDataURL(url, { width: 500, margin: 1 }));
    setModal("qr");
  }
  function descargarPdfQr() {
    if (!grupo || !qrImagen) return;
    const url = `${window.location.origin}/g/${grupo.codigo}`;
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const w = pdf.internal.pageSize.getWidth();
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(17);
    pdf.text("QR de la clase", w / 2, 60, { align: "center" });
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(12);
    pdf.text(`${grupo.nombre} (${grupo.codigo})`, w / 2, 80, { align: "center" });
    pdf.addImage(qrImagen, "PNG", (w - 320) / 2, 110, 320, 320);
    pdf.setFontSize(10);
    pdf.text("Escanea este código con la cámara de tu teléfono", w / 2, 465, { align: "center" });
    pdf.text("para registrar tu asistencia en la clase vigente.", w / 2, 480, { align: "center" });
    pdf.setFontSize(9);
    pdf.text(url, w / 2, 510, { align: "center" });
    pdf.text("Control de Asistencia · El QR es permanente: siempre refleja la sesión abierta del grupo.", w / 2, 800, { align: "center" });
    pdf.save(`qr_clase_${grupo.codigo}.pdf`);
  }

  const chipEstado = (e: string) =>
    e === "Abierta" ? '<span class="chip ok">Abierta</span>' :
    e === "Programada" ? '<span class="chip info">Programada</span>' :
    e === "Cancelada" ? '<span class="chip">Cancelada</span>' : '<span class="chip">Cerrada</span>';

  return (
    <>
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        {/* ── Lista + nuevo grupo ── */}
        <div className="card" style={{ width: 300 }}>
          <h2>Grupos</h2>
          {grupos.map(g => (
            <button key={g.id} className="btn" style={{ display: "block", width: "100%", textAlign: "left", marginBottom: 6, borderColor: g.id === seleccion ? "var(--primario)" : undefined }}
              onClick={() => seleccionar(g.id)}>
              <strong>{g.nombre}</strong> <span className="muted">· {g.codigo}</span>
              <div className="muted">{g.estudiantes} estudiantes · {g.sesiones} sesiones ({g.sesionesCerradas} cerradas){g.sesionAbiertaId ? " · 🟢 EN VIVO" : ""}</div>
            </button>
          ))}
          <button className="btn" style={{ width: "100%", marginTop: 6 }} onClick={async () => { setModal("singrupo"); setSinGrupoLista(await cargarSinGrupo()); }}>
            👤 Estudiantes sin grupo asignado
          </button>
          <form action={async (fd) => { if (manejar(await accionCrearGrupo(fd))) { setModal(null); } }}
            style={{ borderTop: "1px solid var(--borde)", marginTop: 12, paddingTop: 10 }}>
            <h3>Nuevo grupo</h3>
            <label>Nombre <input name="nombre" placeholder="Ej: Matemáticas I" required /></label>
            <label>Descripción <input name="descripcion" placeholder="Opcional" /></label>
            <p className="muted" style={{ margin: "4px 0 8px" }}>El código del grupo se genera automáticamente.</p>
            <button className="btn primary" type="submit">+ Crear grupo</button>
          </form>
        </div>

        {/* ── Detalle ── */}
        <div style={{ flex: 1, minWidth: 320 }}>
          {!grupo ? (
            <div className="card vacio">Selecciona un grupo de la lista o crea uno nuevo para comenzar.</div>
          ) : (
            <>
              <div className="card">
                <h1 style={{ fontSize: 19 }}>{grupo.nombre} ({grupo.codigo})</h1>
                <p className="muted">{grupo.descripcion || ""} · {grupo.estado}</p>
                <div className="acciones-tabla" style={{ marginTop: 10 }}>
                  <button className="btn primary" onClick={async () => {
                    const fd = new FormData();
                    fd.set("grupoId", String(grupo.id));
                    fd.set("duracion", "90");
                    if (manejar(await accionProgramarSesion(fd))) setSesiones(await cargarSesiones(grupo.id));
                  }}>▶ Abrir sesión ahora</button>
                  <button className="btn" onClick={() => setModal("programar")}>🗓 Programar sesión</button>
                  <button className="btn primary" onClick={abrirModalQr}>📱 QR del grupo</button>
                  <button className="btn" onClick={() => setModal("editar")}>✏ Editar</button>
                  <button className="btn ghost" onClick={async () => {
                    if (!confirm(`¿Cerrar el grupo "${grupo.nombre}"? No podrá abrir nuevas sesiones.`)) return;
                    const fd = new FormData(); fd.set("id", String(grupo.id));
                    if (manejar(await accionCerrarGrupo(fd))) { /* el estado se refresca al recargar */ }
                  }}>🏁 Cerrar</button>
                  <button className="btn danger" onClick={async () => {
                    if (!confirm(`¿Eliminar el grupo "${grupo.nombre}" (${grupo.codigo})? Se borrarán sus sesiones y asistencias, y sus estudiantes quedarán SIN GRUPO. No se puede deshacer.`)) return;
                    const fd = new FormData(); fd.set("id", String(grupo.id));
                    if (manejar(await accionEliminarGrupo(fd))) { setSeleccion(null); }
                  }}>🗑 Eliminar</button>
                </div>
              </div>

              {/* Sesiones — parte superior del detalle */}
              <div className="card">
                <h2>Sesiones {!cargandoSes && sesiones.length > 0 && <span className="chip info">{sesiones.length} en total</span>}</h2>
                {cargandoSes ? (
                  <p className="cargando"><span className="spinner" /> Cargando sesiones…</p>
                ) : sesiones.length === 0 ? (
                  <p className="vacio">Sin sesiones aún. Abre la primera con «Abrir sesión ahora» o programa una.</p>
                ) : (
                  <table className="tabla">
                    <thead><tr><th>N.º</th><th>Fecha</th><th>Tema</th><th>Código</th><th>Presentes</th><th>Estado</th><th>Acciones</th></tr></thead>
                    <tbody>
                      {sesiones.map(s => (
                        <tr key={s.id}>
                          <td><b>{String(s.numero).padStart(2, "0")}</b></td>
                          <td>{fmt(s.inicio)}{esHoy(s.inicio) && <> <span className="chip ok">HOY</span></>}</td>
                          <td>{s.tema || "—"}{s.enlace_virtual && <> <a href={s.enlace_virtual} target="_blank" rel="noreferrer" title={s.enlace_virtual}>🎥</a></>}</td>
                          <td><span className="chip codigo">{s.codigo}</span></td>
                          <td><b>{s.presentes}</b> / {totalEst}</td>
                          <td dangerouslySetInnerHTML={{ __html: chipEstado(s.estado) }} />
                          <td className="acciones-tabla">
                            {s.estado === "Abierta" && <Link className="btn small primary" href={`/admin/en-vivo?sesion=${s.id}`}>En vivo</Link>}
                            {s.estado === "Programada" && (
                              <button className="btn small primary" onClick={async () => {
                                const fd = new FormData(); fd.set("id", String(s.id));
                                if (manejar(await accionAbrirSesion(fd))) { setSesiones(await cargarSesiones(grupo.id)); }
                              }}>▶ Abrir ahora</button>
                            )}
                            {s.estado !== "Cancelada" && (
                              <button className="btn small ghost" onClick={async () => {
                                if (!confirm("¿Cancelar esta sesión? No computará para el porcentaje.")) return;
                                const fd = new FormData(); fd.set("id", String(s.id));
                                if (manejar(await accionCancelarSesion(fd))) setSesiones(await cargarSesiones(grupo.id));
                              }}>Cancelar</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Estudiantes — acordeón minimizado: la lista se carga solo al abrir */}
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <button className="btn" style={{ fontWeight: 700 }} onClick={alternarEstudiantes}>
                    {verEstudiantes ? "▾" : "▸"} Estudiantes ({totalEst})
                  </button>
                  {verEstudiantes && (
                    <button className="btn primary small" onClick={() => setModal("nuevo-estudiante")}>+ Agregar estudiante</button>
                  )}
                </div>
                {verEstudiantes && (
                  <>
                    <p className="muted" style={{ marginTop: 6, marginBottom: 10 }}>
                      ℹ️ Los estudiantes provienen de la lista oficial, del alta manual o de su registro propio. Podés agregarlos y editarlos directamente (✏).
                    </p>
                    {cargandoEst ? (
                      <p className="cargando"><span className="spinner" /> Cargando estudiantes…</p>
                    ) : estudiantes.length === 0 ? (
                      <p className="vacio">Sin estudiantes todavía. Se cargan con la importación de la lista oficial (Sistema) o cuando se registran por su cuenta.</p>
                    ) : (
                      <table className="tabla">
                        <thead><tr><th>Estudiante</th><th>Cédula</th><th>Carrera</th><th>Origen</th><th>% Asistencia</th><th>Examen final</th><th>Acciones</th></tr></thead>
                        <tbody>
                          {estudiantes.map(e => (
                            <tr key={e.id}>
                              <td><strong>{e.nombre}</strong><div className="muted">{e.correo || e.telefono || ""}</div></td>
                              <td>{e.cedula}</td>
                              <td>{e.carrera || "—"}</td>
                              <td>{e.origen === "Excel" ? <span className="chip info">Lista oficial</span> : <span className="chip">Autoregistro</span>}</td>
                              <td><div className="pct"><div className="bar"><div className={`fill ${e.porcentaje >= 80 ? "ok" : "warn"}`} style={{ width: `${Math.min(e.porcentaje, 100)}%` }} /></div><span>{e.porcentaje}%</span></div>
                                <div className="muted">{e.asistencias} de {e.totalSesiones} sesiones</div></td>
                              <td>{e.totalSesiones === 0 ? <span className="chip">Sin sesiones</span> : e.elegible ? <span className="chip ok">✓ Habilitado</span> : <span className="chip err">✗ No habilitado</span>}</td>
                              <td className="acciones-tabla">
                                <button className="btn small" title="Editar datos del estudiante"
                                  onClick={() => { setEditarE(e); setModal("editar-estudiante"); }}>✏</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Modal: Programar sesión ── */}
      {modal === "programar" && grupo && (
        <Ventana titulo="🗓 Programar sesión de clase" onClose={() => setModal(null)}>
          <p className="muted">La sesión quedará <b>Programada</b>: el QR del grupo la reflejará automáticamente y el registro se habilitará solo a la fecha y hora indicadas (hora de Bolivia).</p>
          <form action={async (fd) => {
            fd.set("grupoId", String(grupo.id));
            if (manejar(await accionProgramarSesion(fd))) {
              setModal(null);
              setProg({ tema: "", fecha: "", hora: "", duracion: "90", enlace: "" });
              setSesiones(await cargarSesiones(grupo.id));
            }
            // Si falla, los campos conservan lo escrito (estado controlado).
          }}>
            <label>Tema de la clase <input name="tema" value={prog.tema} onChange={progSet("tema")} placeholder="Ej: Ecuaciones de segundo grado" /></label>
            <label>🎥 Enlace de la clase virtual (Google Meet)
              <input name="enlaceVirtual" type="url" value={prog.enlace} onChange={progSet("enlace")} placeholder="https://meet.google.com/xxx-xxxx-xxx" />
            </label>
            <div className="fila-campos">
              <label>Fecha <input name="fecha" type="date" required value={prog.fecha} onChange={progSet("fecha")} /></label>
              <label>Hora (Bolivia) <input name="hora" type="time" required value={prog.hora} onChange={progSet("hora")} /></label>
              <label>Duración
                <select name="duracion" value={prog.duracion} onChange={progSet("duracion")}>
                  <option value="30">30 min</option><option value="60">1 hora</option>
                  <option value="90">1 h 30 min</option><option value="120">2 horas</option>
                </select>
              </label>
            </div>
            <p className="muted">Se creará código QR para el control de asistencia estudiantil.</p>
            <button className="btn primary" style={{ marginTop: 12 }} type="submit">Programar sesión</button>
          </form>
        </Ventana>
      )}

      {/* ── Modal: Editar grupo ── */}
      {modal === "editar" && grupo && (
        <Ventana titulo={`✏ Editar grupo — ${grupo.nombre}`} onClose={() => setModal(null)}>
          <p className="muted">Código interno: <span className="chip codigo">{grupo.codigo}</span> (no se puede modificar)</p>
          <form action={async (fd) => {
            fd.set("id", String(grupo.id));
            if (manejar(await accionEditarGrupo(fd))) { setModal(null); }
          }}>
            <label>Nombre <input name="nombre" defaultValue={grupo.nombre} required /></label>
            <label>Descripción <input name="descripcion" defaultValue={grupo.descripcion || ""} /></label>
            <button className="btn primary" style={{ marginTop: 12 }} type="submit">Guardar cambios</button>
          </form>
        </Ventana>
      )}

      {/* ── Modal: QR del grupo ── */}
      {modal === "qr" && grupo && (
        <Ventana titulo={`📱 QR de la clase — ${grupo.nombre} (${grupo.codigo})`} onClose={() => setModal(null)}>
          <div className="qr-marco" style={{ maxWidth: 300, margin: "10px auto" }}>
            {qrImagen ? <img src={qrImagen} alt="QR del grupo" /> : <p className="muted">Generando…</p>}
            <p className="muted" style={{ margin: "6px 0 0" }}>Apunta a: <b>{typeof window !== "undefined" ? window.location.origin : ""}/g/{grupo.codigo}</b></p>
          </div>
          <p className="muted">Este QR es <b>permanente</b>: compártelo con los estudiantes. Cada vez que abras una sesión, al escanearlo registrarán la asistencia de la clase vigente (requieren iniciar sesión con su cuenta). Para publicarlo en el aula virtual, copia el enlace:</p>
          <button className="btn" style={{ width: "100%", marginTop: 6 }} onClick={() => navigator.clipboard.writeText(`${window.location.origin}/g/${grupo.codigo}`)}>📋 Copiar enlace del registro</button>
          <button className="btn primary" style={{ width: "100%", marginTop: 6 }} onClick={descargarPdfQr}>⬇ Descargar en PDF</button>
        </Ventana>
      )}

      {/* ── Modal: Nuevo estudiante ── */}
      {modal === "nuevo-estudiante" && grupo && (
        <Ventana titulo={`👤 Agregar estudiante a ${grupo.nombre}`} onClose={() => setModal(null)}>
          <p className="muted" style={{ marginTop: -6 }}>
            Alta directa sin importación: el estudiante queda asignado a este grupo y podrá ingresar con su carnet.
          </p>
          <form action={async (fd) => {
            fd.set("grupoId", String(grupo.id));
            if (manejar(await accionCrearEstudiante(fd))) {
              setModal(null);
              cargarListaEstudiantes(grupo.id);
            }
          }}>
            <div className="fila-campos">
              <label>Cédula (CI) <input name="cedula" required autoFocus placeholder="Ej: 10525690" /></label>
              <label>Carrera <input name="carrera" placeholder="Ej: MEDICINA" /></label>
            </div>
            <label>Nombres <input name="nombres" required placeholder="Ej: Juan Pérez" /></label>
            <div className="fila-campos">
              <label>Apellido paterno <input name="apellidoPaterno" /></label>
              <label>Apellido materno <input name="apellidoMaterno" /></label>
            </div>
            <div className="fila-campos">
              <label>📱 Celular <input name="telefono" inputMode="tel" placeholder="Ej: 71234567" /></label>
              <label>✉️ Correo <input name="correo" type="email" placeholder="correo@ejemplo.com" /></label>
            </div>
            <button className="btn primary" style={{ marginTop: 12 }} type="submit">Agregar estudiante</button>
          </form>
        </Ventana>
      )}

      {/* ── Modal: Editar estudiante ── */}
      {modal === "editar-estudiante" && editarE && grupo && (
        <Ventana titulo={`✏ Editar estudiante — ${editarE.nombre}`} onClose={() => setModal(null)}>
          <p className="muted" style={{ marginTop: -6 }}>
            Origen: {editarE.origen === "Excel" ? "lista oficial" : "autoregistro"} · Como administrador podés modificar todos los campos.
          </p>
          <form action={async (fd) => {
            fd.set("id", String(editarE.id));
            if (manejar(await accionEditarEstudiante(fd))) {
              setModal(null);
              cargarListaEstudiantes(grupo.id);
            }
          }}>
            <div className="fila-campos">
              <label>Cédula (CI) <input name="cedula" defaultValue={editarE.cedula} required /></label>
              <label>Carrera <input name="carrera" defaultValue={editarE.carrera || ""} placeholder="Ej: MEDICINA" /></label>
            </div>
            <label>Nombres <input name="nombres" defaultValue={editarE.nombres} required /></label>
            <div className="fila-campos">
              <label>Apellido paterno <input name="apellidoPaterno" defaultValue={editarE.apellido_paterno} /></label>
              <label>Apellido materno <input name="apellidoMaterno" defaultValue={editarE.apellido_materno || ""} /></label>
            </div>
            <div className="fila-campos">
              <label>📱 Celular <input name="telefono" defaultValue={editarE.telefono || ""} inputMode="tel" /></label>
              <label>✉️ Correo <input name="correo" defaultValue={editarE.correo || ""} type="email" /></label>
            </div>
            <label>Grupo
              <select name="grupoId" defaultValue={String(editarE.grupo_id ?? grupo.id)}>
                <option value="">— sin grupo —</option>
                {grupos.map(x => <option key={x.id} value={x.id}>{x.nombre} ({x.codigo})</option>)}
              </select>
            </label>
            <button className="btn primary" style={{ marginTop: 12 }} type="submit">Guardar cambios</button>
          </form>
        </Ventana>
      )}

      {/* ── Modal: Estudiantes sin grupo ── */}
      {modal === "singrupo" && (
        <Ventana titulo="👤 Estudiantes sin grupo asignado" onClose={() => setModal(null)}>
          <p className="muted">Se registraron desde el formulario de acceso. Asígnales un grupo para que computen en las sesiones.</p>
          {sinGrupoLista.length === 0 && <p className="vacio">No hay estudiantes pendientes 🎉</p>}
          {sinGrupoLista.map(e => (
            <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "center", borderBottom: "1px solid var(--borde)", padding: "8px 0" }}>
              <div style={{ flex: 1 }}><b>{e.nombre}</b> <span className="muted">{e.cedula}</span></div>
              <select className="sel-grupo" style={{ width: 200 }} onChange={ev => setAsignarA(Number(ev.target.value) || null)} defaultValue="">
                <option value="">— grupo —</option>
                {grupos.filter(x => x.estado === "Activo").map(x => <option key={x.id} value={x.id}>{x.nombre} ({x.codigo})</option>)}
              </select>
              <button className="btn small primary" onClick={async () => {
                if (!asignarA) return;
                const fd = new FormData(); fd.set("estudianteId", String(e.id)); fd.set("grupoId", String(asignarA));
                if (manejar(await accionAsignarGrupo(fd))) { setSinGrupoLista(await cargarSinGrupo()); }
              }}>Asignar</button>
            </div>
          ))}
        </Ventana>
      )}

      {/* Aviso flotante */}
      {aviso && (
        <div style={{ position: "fixed", right: 18, bottom: 18, background: aviso.tipo === "err" ? "var(--err)" : aviso.tipo === "warn" ? "var(--warn)" : "#0f172a", color: "#fff", padding: "10px 16px", borderRadius: 9, fontSize: 13, zIndex: 100, maxWidth: 380 }}>
          {aviso.texto}
        </div>
      )}
    </>
  );
}

function Ventana({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal" style={{ position: "fixed", inset: 0, background: "rgba(17,24,39,.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50, padding: 20 }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-card" style={{ background: "#fff", borderRadius: 12, padding: "22px 24px", width: 640, maxWidth: "100%", maxHeight: "88vh", overflowY: "auto" }}>
        <h2 style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          {titulo}
          <button className="cerrar-x" onClick={onClose} style={{ background: "none", border: 0, fontSize: 20, cursor: "pointer", color: "var(--muted)" }}>✕</button>
        </h2>
        {children}
      </div>
    </div>
  );
}
