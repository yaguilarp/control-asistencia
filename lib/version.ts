/**
 * Versión del aplicativo mostrada en el login.
 * Base: 1.3.3 — en Vercel se acompaña del SHA del commit desplegado,
 * por lo que cambia automáticamente en cada publicación.
 */
export const VERSION_BASE = "1.3.3";

export function versionApp(): string {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  return sha ? `v${VERSION_BASE} · ${sha}` : `v${VERSION_BASE} (dev)`;
}
