import { estaAutenticado } from "@/lib/acciones";
import { redirect } from "next/navigation";
import { cerrarSesionAdmin } from "@/lib/acciones";

const OPCIONES = [
  { href: "/admin", texto: "📊 Tablero" },
  { href: "/admin/grupos", texto: "🏫 Grupos" },
  { href: "/admin/en-vivo", texto: "📱 Sesión en vivo" },
  { href: "/admin/reportes", texto: "📈 Reportes" },
  { href: "/admin/sistema", texto: "⚙ Sistema" },
];

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  if (!(await estaAutenticado())) redirect("/ingresar");
  return (
    <div className="app-admin">
      <aside className="sidebar-admin">
        <div className="brand">🎓 Control de Asistencia</div>
        <nav>
          {OPCIONES.map(o => (
            <a key={o.href} className="nav-btn" href={o.href}>{o.texto}</a>
          ))}
        </nav>
        <div className="pie-sidebar">
          <form action={cerrarSesionAdmin}>
            <button className="btn ghost small" type="submit">Salir</button>
          </form>
        </div>
      </aside>
      <main className="main-admin">{children}</main>
    </div>
  );
}
