import { NextResponse } from "next/server";
import { estaAutenticado } from "@/lib/acciones";
import { informeSemanal, informeRango, politica } from "@/lib/datos";
import { generarInformeDocx, type InformeDatos } from "@/lib/informe-docx";

export const dynamic = "force-dynamic";

/**
 * Descarga el informe de asistencias en JSON (?formato=json) o Word
 * (?formato=docx): por semana del periodo (?semana=N) o por rango de
 * fechas (?desde=YYYY-MM-DD&hasta=YYYY-MM-DD). Sin parámetros descarga
 * todas las semanas del periodo en un solo archivo.
 */
export async function GET(req: Request) {
  if (!(await estaAutenticado())) return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const desde = params.get("desde"), hasta = params.get("hasta"), semParam = params.get("semana");
  const formato = params.get("formato") === "docx" ? "docx" : "json";

  let informe: InformeDatos | { generadoEl: string; totalSemanas: number; semanas: InformeDatos[] };
  let nombreBase;
  if (semParam) {
    const pol = await politica();
    const diasDesdeInicio = Math.floor((Date.now() - new Date(pol.periodoInicio + "T00:00:00Z").getTime()) / 86400000);
    const max = Math.max(1, Math.min(60, Math.ceil((diasDesdeInicio + 1) / 7)));
    const s = Number(semParam);
    if (!Number.isInteger(s) || s < 1 || s > max) return NextResponse.json({ error: "Número de semana inválido" }, { status: 400 });
    informe = await informeSemanal(s);
    nombreBase = `INFORME SEMANA ${s}`;
  } else if (desde && hasta && /^\d{4}-\d{2}-\d{2}$/.test(desde) && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) {
    if (desde > hasta) return NextResponse.json({ error: "La fecha inicial es posterior a la final" }, { status: 400 });
    informe = await informeRango(desde, hasta);
    nombreBase = `informe_${desde}_a_${hasta}`;
  } else {
    const pol = await politica();
    const diasDesdeInicio = Math.floor((Date.now() - new Date(pol.periodoInicio + "T00:00:00Z").getTime()) / 86400000);
    const max = Math.max(1, Math.min(60, Math.ceil((diasDesdeInicio + 1) / 7)));
    const semanas = [];
    for (let s = 1; s <= max; s++) semanas.push(await informeSemanal(s));
    informe = { generadoEl: new Date().toISOString(), totalSemanas: max, semanas };
    nombreBase = `informes_semanales_1_a_${max}`;
  }

  if (formato === "docx") {
    if ("semanas" in informe) return NextResponse.json({ error: "El formato Word se genera para una semana o rango específico" }, { status: 400 });
    const buffer = await generarInformeDocx(informe as InformeDatos);
    const nombre = `${nombreBase.toUpperCase().replace(/ /g, "_")}.docx`;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${nombre}"`,
      },
    });
  }

  return new NextResponse(JSON.stringify(informe, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nombreBase}.json"`,
    },
  });
}
