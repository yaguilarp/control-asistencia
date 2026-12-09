import { NextResponse } from "next/server";
import { reporteGrupo, historialEstudiante, politica } from "@/lib/datos";
import { fechaHoraLocal, horaLocal } from "@/lib/tiempo";

function celda(v: unknown) {
  const s = String(v ?? "");
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(_req: Request, { params }: { params: Promise<{ grupoId: string }> }) {
  const { grupoId } = await params;
  const r = await reporteGrupo(Number(grupoId));
  if ("error" in r) return NextResponse.json(r, { status: 404 });

  const filas = [
    ["Cédula", "Nombre", "Sesiones cerradas", "Asistencias", "Inasistencias", "Porcentaje", "Habilitado examen (>=80%)"],
    ...r.estudiantes.map(e => [e.cedula, e.nombre, e.totalSesiones, e.asistencias, e.inasistencias, `${e.porcentaje}%`, e.totalSesiones > 0 && e.elegible ? "SÍ" : "NO"]),
    ["", `Resumen: ${r.resumen.totalSesiones} sesiones`, "", `Promedio: ${r.resumen.promedio}%`, "", "", `Habilitados: ${r.resumen.habilitados} de ${r.resumen.totalSesiones && r.estudiantes.length ? r.estudiantes.length : 0}`],
  ];
  const csv = filas.map(f => f.map(celda).join(";")).join("\r\n");
  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reporte_${r.grupo.nombre.replace(/ /g, "_")}.csv"`,
    },
  });
}

// Export auxiliar en el mismo archivo: historial CSV
export async function POST(req: Request) {
  const { estudianteId } = await req.json();
  const h = await historialEstudiante(Number(estudianteId));
  if ("error" in h) return NextResponse.json(h, { status: 404 });
  const { zona } = await politica();
  const filas = [
    ["Estudiante", h.nombre], ["Cédula", h.cedula], ["Grupo", h.grupo],
    ["Porcentaje actual", `${h.porcentaje}%`], ["Habilitado examen (>=80%)", h.totalSesiones > 0 && h.elegible ? "SÍ" : "NO"],
    ["", ""], ["Fecha", "Tema", "Estado", "Hora", "% acumulado"],
    ...h.sesiones.map(f => [
      fechaHoraLocal(f.fecha, zona), f.tema ?? "",
      f.estado === "P" ? "Presente" : "Ausente",
      f.hora ? horaLocal(f.hora, zona) : "",
      `${f.porcentajeAcumulado}%`,
    ]),
  ];
  const csv = filas.map(f => f.map(celda).join(";")).join("\r\n");
  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="historial_${h.cedula}.csv"`,
    },
  });
}
