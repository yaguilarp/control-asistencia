import { NextResponse } from "next/server";
import { matrizAsistencia } from "@/lib/datos";
import { estaAutenticado } from "@/lib/acciones";

export const dynamic = "force-dynamic";

/** Exporta la matriz de asistencia diaria (P/F, % semanal y total) a Excel. */
export async function GET(_req: Request, { params }: { params: Promise<{ grupoId: string }> }) {
  if (!(await estaAutenticado())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const { grupoId } = await params;
  const m = await matrizAsistencia(Number(grupoId));
  if ("error" in m) return NextResponse.json(m, { status: Number(m.codigo) || 400 });

  const celda = (v: string) => {
    if (v === "F") return `<td style="background:#fee2e2;color:#dc2626;text-align:center">F</td>`;
    if (v === "P") return `<td style="background:#dcfce7;color:#16a34a;text-align:center">P</td>`;
    return `<td style="text-align:center;color:#9ca3af">–</td>`;
  };
  const th = (t: string) => `<th style="background:#2563eb;color:#fff;border:1px solid #1d4ed8;text-align:center;padding:4px 8px">${t}</th>`;
  // Una sola celda por % semanal: la cabecera «% SEM N» tiene una columna,
  // dos celdas aquí desalineaban todo lo posterior.
  const sem = (t: string) => `<td style="background:#eef2ff;text-align:center;font-weight:bold">${t}%</td>`;

  let filasHtml = "";
  m.estudiantes.forEach((e, i) => {
    let celdas = "";
    let semActual = 1;
    m.sesiones.forEach((s, idx) => {
      if (s.semanaN !== semActual) {
        celdas += sem(String(e.pctSemana[s.semanaN - 2] ?? 0));
        semActual = s.semanaN;
      }
      celdas += celda(e.celdas[idx]);
    });
    celdas += sem(String(e.pctSemana[m.semanas.length - 1] ?? 0));
    celdas += `<td style="background:#eef2ff;text-align:center">${e.pctTotal}%</td>`;
    filasHtml += `<tr>
      <td style="text-align:center">${i + 1}</td>
      <td style="text-align:center">${e.cedula}</td>
      <td style="text-align:left">${e.nombre}</td>${celdas}</tr>`;
  });

  let encHtml = th("N°") + th("C.I.") + th("APELLIDOS Y NOMBRES");
  let semActual = 1;
  m.sesiones.forEach(s => {
    if (s.semanaN !== semActual) {
      encHtml += th(`% SEM ${s.semanaN - 1}`);
      semActual = s.semanaN;
    }
    encHtml += th(s.etiqueta);
  });
  encHtml += th(`% SEM ${m.semanas.length}`) + th("% TOTAL");

  const html = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head>
<body><h3>Asistencia diaria — ${m.grupo.nombre} (${m.grupo.codigo})</h3>
<table style="border-collapse:collapse;font-family:Segoe UI,Arial;font-size:12px">${`<tr>${encHtml}</tr>`}${filasHtml}</table></body></html>`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="asistencia_${m.grupo.codigo}.xls"`,
    },
  });
}
