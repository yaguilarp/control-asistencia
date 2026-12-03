import * as XLSX from "xlsx";
import type { FilaExcel } from "./datos";

/**
 * Lee el libro de la lista oficial y extrae las filas de estudiantes de
 * todas las hojas que tengan la cabecera esperada
 * (CI | Apellidos y Nombres | Grupo | Carrera | Nro. Celular | email).
 * La cabecera se detecta automáticamente dentro de las primeras 10 filas,
 * de modo que funciona aunque el archivo traiga títulos institucionales arriba.
 */
export function leerFilasEstudiantes(buffer: Buffer): { filas: FilaExcel[]; hojas: string[] } {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const filas: FilaExcel[] = [];
  const hojas: string[] = [];

  for (const nombre of wb.SheetNames) {
    const matriz = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[nombre], { header: 1, defval: "" });

    let idxCabecera = -1;
    let col = { ci: -1, nombres: -1, grupo: -1, carrera: -1, celular: -1, correo: -1 };
    for (let i = 0; i < Math.min(10, matriz.length); i++) {
      const fila = (matriz[i] ?? []).map(c => String(c ?? "").trim().toLowerCase());
      const ci = fila.findIndex(c => c === "ci" || c === "cédula" || c === "cedula" || c === "documento");
      const nombres = fila.findIndex(c => c.includes("apellidos") && c.includes("nombres"));
      if (ci < 0 || nombres < 0) continue;
      idxCabecera = i;
      col = {
        ci, nombres,
        grupo: fila.findIndex(c => c === "grupo" || c.includes("grupo")),
        carrera: fila.findIndex(c => c.includes("carrera")),
        celular: fila.findIndex(c => c.includes("celular") || c.includes("teléfono") || c.includes("telefono")),
        correo: fila.findIndex(c => c.includes("email") || c.includes("correo") || c.includes("e-mail")),
      };
      break;
    }
    if (idxCabecera < 0) continue;
    hojas.push(nombre);

    for (let i = idxCabecera + 1; i < matriz.length; i++) {
      const fila = matriz[i] ?? [];
      const celda = (c: number) => (c >= 0 ? String(fila[c] ?? "").trim() : "");
      const ci = celda(col.ci);
      const apellidosNombres = celda(col.nombres);
      if (!ci || !apellidosNombres) continue;
      // Omitir filas de resumen/total (p. ej. "Estudiantes inscritos: 80")
      if (/^[a-záéíóúñ]+( [a-záéíóúñ]+)*:/i.test(apellidosNombres)) continue;
      filas.push({
        ci, apellidosNombres,
        grupo: celda(col.grupo), carrera: celda(col.carrera),
        celular: celda(col.celular), correo: celda(col.correo),
      });
    }
  }

  return { filas, hojas };
}
