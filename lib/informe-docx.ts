import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, AlignmentType, VerticalAlign, ImageRun,
  ExternalHyperlink, ShadingType, Header,
} from "docx";
import QRCode from "qrcode";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

/* Tipos espejo del JSON generado por informeSemanal()/informeRango() */
type SesionDia = {
  fecha: string; dia: string; horaInicio: string; horaFin: string;
  estado: string; presentes: number; ausentes: number;
  ausentesNombres: string[]; pctDia: number;
};
type GrupoInforme = {
  grupoMed: string; nombreBaseDatos: string; codigoBaseDatos: string;
  horario: string | null; estudiantesRegistrados: number;
  asistenciaSemanaPct: number; promedioAsistentesPorClase: number;
  temasYSubtemas: string; actividadesYObservaciones: string;
  sesiones: SesionDia[];
  estudiantes: { cedula: string; nombre: string; valores: string[]; pct: number }[];
};
export type InformeDatos = {
  curso: string; docente: string; asignatura: string; numeroInforme: string;
  fechaDesde: string; fechaHasta: string; periodoTexto: string; fechaEntrega: string;
  numeroTemasAvanzados: number | null;
  enlaces: { classroom: Record<string, string>; meet: Record<string, string> };
  grupos: GrupoInforme[];
};

const BORDE = { style: BorderStyle.SINGLE, size: 4, color: "6B7280" };
const BORDES = { top: BORDE, bottom: BORDE, left: BORDE, right: BORDE, insideHorizontal: BORDE, insideVertical: BORDE };
const FONT = "Corbel";
const AZUL_USFX = "1F4E79";
const ROJO_USFX = "C00000";

const tr = (t: string, o: { bold?: boolean; color?: string; size?: number } = {}) =>
  new TextRun({ text: t, bold: o.bold, color: o.color ?? "111827", font: FONT, size: o.size ?? 18 });
const par = (t: string, o: { bold?: boolean; color?: string; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; before?: number; after?: number } = {}) =>
  new Paragraph({ alignment: o.align, spacing: { before: o.before ?? 0, after: o.after ?? 80 }, children: [tr(t, o)] });
const linea = (paras: (Paragraph | null)[]) => paras.filter(Boolean) as Paragraph[];

function celda(children: (Paragraph | Table)[], o: { span?: number; w?: number; shade?: string; valign?: boolean } = {}) {
  return new TableCell({
    children,
    columnSpan: o.span,
    width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    shading: o.shade ? { type: ShadingType.CLEAR, fill: o.shade, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
  });
}
const txt = (t: string, o: { bold?: boolean; color?: string; size?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType]; span?: number; w?: number; shade?: string } = {}) =>
  celda([par(t, { bold: o.bold, color: o.color, size: o.size, align: o.align })], { span: o.span, w: o.w, shade: o.shade, valign: true });
const vacias = (n: number) => Array.from({ length: n }, () => par(""));

/** Etiqueta de día para la matriz: L 30/11 */
const etiquetaDia = (s: SesionDia) => `${s.dia.slice(0, 1).toUpperCase()} ${s.fecha.slice(8, 10)}/${s.fecha.slice(5, 7)}`;

/** Genera el archivo .docx del informe semanal a partir de los datos consolidados. */
export async function generarInformeDocx(inf: InformeDatos): Promise<Buffer> {
  const groups = inf.grupos;
  const primera = groups[0]?.sesiones[0];
  const headerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: BORDES,
    rows: [
      new TableRow({ children: [txt("NOMBRE:", { bold: true, w: 30 }), txt(inf.docente, { span: 2, w: 70 })] }),
      new TableRow({ children: [txt("FECHA DE ENTREGA:", { bold: true }), txt(inf.fechaEntrega, { span: 2 })] }),
      new TableRow({
        children: [
          txt("N° DE GRUPOS:", { bold: true }),
          celda(groups.map(g => par(g.grupoMed)), { w: 40 }),
          txt("NÚMERO TEMAS AVANZADOS:", { bold: true, w: 30 }),
          txt(String(inf.numeroTemasAvanzados ?? 2), { w: 30 }),
        ],
      }),
      new TableRow({
        children: [
          txt("ASIGNATURA:", { bold: true, w: 30 }),
          txt(inf.asignatura, { w: 40 }),
          celda([
            par(`NÚMERO DE INFORME: ${inf.numeroInforme}`, { bold: true }),
            par(`(${inf.periodoTexto})`),
          ], { w: 30 }),
        ],
      }),
      new TableRow({
        children: [
          txt("ENLACE CLASSROOM:", { bold: true }),
          celda(groups.map(g => new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              tr(`${g.grupoMed} `),
              new ExternalHyperlink({
                children: [new TextRun({ text: inf.enlaces.classroom[g.grupoMed] ?? "", style: "Hyperlink", font: FONT, size: 20 })],
                link: inf.enlaces.classroom[g.grupoMed] ?? "",
              }),
            ],
          })), { span: 2 }),
        ],
      }),
      new TableRow({
        children: [
          txt("ENLACES GOOGLE MEET:", { bold: true }),
          celda(groups.map(g => new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              tr(`${g.grupoMed} `),
              new ExternalHyperlink({
                children: [new TextRun({ text: inf.enlaces.meet[g.grupoMed] ?? "", style: "Hyperlink", font: FONT, size: 20 })],
                link: inf.enlaces.meet[g.grupoMed] ?? "",
              }),
            ],
          })), { span: 2 }),
        ],
      }),
    ],
  });

  const cumplimiento = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: BORDES,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          txt("TEMA Y ÚLTIMO SUBTITULO AVANZADO", { bold: true, w: 26, align: AlignmentType.CENTER, shade: ROJO_USFX, color: "FFFFFF" }),
          txt("N° DE GRUPO", { bold: true, w: 12, align: AlignmentType.CENTER, shade: ROJO_USFX, color: "FFFFFF" }),
          txt("FECHA Y HORA", { bold: true, w: 16, align: AlignmentType.CENTER, shade: ROJO_USFX, color: "FFFFFF" }),
          txt("N° PROMEDIO DE EST.", { bold: true, w: 20, align: AlignmentType.CENTER, shade: ROJO_USFX, color: "FFFFFF" }),
          txt("ACTIVIDADES Y OBSERVACIONES", { bold: true, w: 26, align: AlignmentType.CENTER, shade: ROJO_USFX, color: "FFFFFF" }),
        ],
      }),
      ...groups.map(g => new TableRow({
        cantSplit: true,
        children: [
          celda([...vacias(4), ...(g.temasYSubtemas ? [par(g.temasYSubtemas)] : [])], { w: 26 }),
          txt(g.grupoMed, { align: AlignmentType.CENTER, w: 12 }),
          celda([
            par(`DEL ${g.sesiones[0]?.fecha.slice(8, 10)}/${g.sesiones[0]?.fecha.slice(5, 7)}/${g.sesiones[0]?.fecha.slice(0, 4)} AL ${g.sesiones.at(-1)?.fecha.slice(8, 10)}/${g.sesiones.at(-1)?.fecha.slice(5, 7)}/${g.sesiones.at(-1)?.fecha.slice(0, 4)}`, { align: AlignmentType.CENTER }),
            par("LUNES A VIERNES", { align: AlignmentType.CENTER }),
            par(g.horario ?? "—", { align: AlignmentType.CENTER }),
          ], { w: 16 }),
          celda([
            par(`De ${g.estudiantesRegistrados} estudiantes registrados ${g.asistenciaSemanaPct} % de asistencia (PROM=${g.promedioAsistentesPorClase})`, { align: AlignmentType.CENTER }),
          ], { w: 20 }),
          celda([...vacias(4), ...(g.actividadesYObservaciones ? [par(g.actividadesYObservaciones)] : [])], { w: 26 }),
        ],
      })),
    ],
  });

  // QR de evidencia (classroom del primer grupo, igual que en los informes Word)
  let qrImage: ImageRun | null = null;
  try {
    const qrUrl = inf.enlaces.classroom[groups[0]?.grupoMed ?? ""] ?? "";
    const qrPng = await QRCode.toBuffer(qrUrl, { type: "png", width: 320, margin: 1 });
    qrImage = new ImageRun({ type: "png", data: qrPng, transformation: { width: 170, height: 170 } });
  } catch { /* sin QR si falla la generación */ }

  const notaEvidencia = new Paragraph({
    spacing: { before: 120, after: 80 },
    children: [new TextRun({
      text: "(Adjuntar a la presente evidencias o medios de verificación validos (registro de inasistencia ADJUNTO, reportes de asistencia de Google Meet, link de acceso a sesiones en línea, claves de aulas en Classrom u otros)",
      italics: true, size: 18, font: FONT, color: "374151",
    })],
  });

  const observaciones = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: BORDES,
    rows: [new TableRow({ children: [celda([par("Observaciones dentro de clases:", { bold: true }), ...vacias(5)], { w: 100 })] })],
  });

  // Registro de asistencia P/F por grupo (evidencia adjunta)
  const thCel = (t: string) => celda([par(t, { bold: true, color: "FFFFFF", align: AlignmentType.CENTER })], { shade: ROJO_USFX });
  const registros: (Table | Paragraph)[] = [];
  for (const g of groups) {
    registros.push(new Paragraph({
      spacing: { before: 200, after: 60 },
      children: [tr(`REGISTRO DE ASISTENCIA — ${g.grupoMed} (${g.nombreBaseDatos})`, { bold: true, size: 21 })],
    }));
    registros.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: BORDES,
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            thCel("N°"), thCel("C.I."), thCel("APELLIDOS Y NOMBRES"),
            ...g.sesiones.map(s => thCel(etiquetaDia(s))),
            thCel("% ASIST."),
          ],
        }),
        ...g.estudiantes.map((e, i) => new TableRow({
          cantSplit: true,
          children: [
            txt(String(i + 1), { align: AlignmentType.CENTER }),
            txt(e.cedula, { align: AlignmentType.CENTER }),
            txt(e.nombre),
            ...e.valores.map(v => v === "F" ? txt("F", { bold: true, color: "FFFFFF", align: AlignmentType.CENTER, shade: ROJO_USFX }) : txt("P", { bold: true, color: "134E4A", align: AlignmentType.CENTER })),
            txt(`${e.pct}%`, { bold: true, color: "134E4A", align: AlignmentType.CENTER, shade: "E2E8F0" }),
          ],
        })),
        new TableRow({
          children: [
            txt("PRESENTES (CURSO)", { bold: true, span: 3, align: AlignmentType.CENTER, shade: "D9D9D9" }),
            ...g.sesiones.map(s => txt(String(s.presentes), { bold: true, align: AlignmentType.CENTER, shade: "D9D9D9" })),
            txt("", { shade: "D9D9D9" }),
          ],
        }),
        new TableRow({
          children: [
            txt("% ASISTENCIA DEL DÍA", { bold: true, span: 3, align: AlignmentType.CENTER, shade: "D9D9D9" }),
            ...g.sesiones.map(s => txt(`${s.pctDia}%`, { bold: true, align: AlignmentType.CENTER, shade: "D9D9D9" })),
            txt(`${g.asistenciaSemanaPct}%`, { bold: true, align: AlignmentType.CENTER, shade: "D9D9D9" }),
          ],
        }),
      ],
    }));
  }

  // Encabezado de página institucional: escudo + texto (como el Word original)
  let logoBuf: Buffer | null = null;
  try { logoBuf = await readFile(join(process.cwd(), "public", "escudo-usfx.png")); } catch { /* sin logo si no está */ }
  const headerInstitucional = new Header({
    children: [new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: BORDES,
      rows: [new TableRow({
        children: [
          celda(logoBuf ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: "png", data: logoBuf, transformation: { width: 62, height: 62 } })] })] : [par("")], { w: 15 }),
          celda([
            par("Universidad Mayor, Real y Pontificia de San Francisco Xavier de Chuquisaca", { bold: true, color: AZUL_USFX, align: AlignmentType.CENTER }),
            par("VICERRECTORADO", { bold: true, color: AZUL_USFX, align: AlignmentType.CENTER }),
            par("DIRECCIÓN DE PLANIFICACIÓN Y EVALUACIÓN ACADÉMICA", { bold: true, color: AZUL_USFX, align: AlignmentType.CENTER }),
          ], { w: 85 }),
        ],
      })],
    })],
  });

  const doc = new Document({
    styles: { default: { document: { run: { font: FONT, size: 20 } } } },
    sections: [{
      headers: { default: headerInstitucional },
      properties: { page: { margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
      children: [
        par("INFORME DE ACTIVIDADES ACADÉMICAS SEMANALES DEL", { bold: true, align: AlignmentType.CENTER, size: 24 }),
        par(inf.curso, { bold: true, align: AlignmentType.CENTER, size: 24, after: 200 }),
        headerTable,
        par("CUMPLIMIENTO DE ACTIVIDADES", { bold: true, size: 24, before: 240, after: 120 }),
        cumplimiento,
        notaEvidencia,
        ...(qrImage ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [qrImage] })] : []),
        observaciones,
        ...registros,
      ],
    }],
  });

  return Packer.toBuffer(doc);
}
