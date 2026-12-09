/**
 * Formatos de fecha/hora en la zona del instituto.
 * El servidor (Vercel) ejecuta en UTC y el navegador en la zona del usuario;
 * sin zona explícita las horas mostradas variaban entre páginas (por ejemplo,
 * una clase de 00:44 aparecía como 04:44 en «Sesión en vivo»).
 */
export const ZONA_INSTITUTO = "America/La_Paz";

/** Fecha DD/MM/AAAA. Acepta fecha pura YYYY-MM-DD sin desfase de zona. */
export function fechaLocal(iso: string, zona = ZONA_INSTITUTO): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  return new Date(iso).toLocaleDateString("es", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: zona });
}

/** Hora HH:mm en la zona del instituto. */
export function horaLocal(iso: string, zona = ZONA_INSTITUTO): string {
  return new Date(iso).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit", timeZone: zona });
}

/** Fecha y hora DD/MM/AAAA HH:mm en la zona del instituto. */
export function fechaHoraLocal(iso: string, zona = ZONA_INSTITUTO): string {
  return new Date(iso).toLocaleString("es", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: zona });
}
