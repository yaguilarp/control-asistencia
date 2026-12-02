import { NextResponse } from "next/server";
import { historialEstudiante } from "@/lib/datos";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const h = await historialEstudiante(Number(id));
  if ("error" in h) return NextResponse.json(h, { status: 404 });

  const filas = [
    ["Estudiante", h.nombre], ["Cédula", h.cedula], ["Grupo", h.grupo],
    ["Porcentaje actual", `${h.porcentaje}%`], ["Habilitado examen (>=80%)", h.totalSesiones > 0 && h.elegible ? "SÍ" : "NO"],
    ["", ""], ["Fecha", "Tema", "Estado", "Hora", "% acumulado"],
    ...h.sesiones.map(f => [
      new Date(f.fecha).toLocaleString("es"), f.tema ?? "",
      f.estado === "P" ? "Presente" : "Ausente",
      f.hora ? new Date(f.hora).toLocaleTimeString("es") : "",
      `${f.porcentajeAcumulado}%`,
    ]),
  ];
  const csv = filas.map(f => f.map(v => {
    const s = String(v ?? "");
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(";")).join("\r\n");
  return new NextResponse("\uFEFF" + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="historial_${h.cedula}.csv"`,
    },
  });
}
