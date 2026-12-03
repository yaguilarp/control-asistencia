/**
 * Portada neutra: separa claramente el acceso del estudiante del administrador.
 * — Estudiantes: /estudiante (login Google/correo, portal, asistencia)
 * — Docente/admin: /ingresar → /admin (login con contraseña)
 */
export default function PaginaInicio() {
  return (
    <div className="centrado" style={{ flexDirection: "column", gap: 18 }}>
      <h1 style={{ fontSize: 24 }}>🎓 Control de Asistencia</h1>
      <p className="muted" style={{ marginTop: -10, textAlign: "center" }}>
        USFX · Preuniversitario 2027 — elegí tu acceso
      </p>

      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center", alignItems: "stretch" }}>
        <a
          href="/estudiante/ingresar"
          className="tarjeta-login"
          style={{ display: "block", textDecoration: "none", color: "inherit", width: 300, border: "2px solid var(--primario)" }}
        >
          <div style={{ fontSize: 42 }}>🎓</div>
          <h2 style={{ fontSize: 17, margin: "4px 0 6px" }}>Soy estudiante</h2>
          <p className="muted" style={{ margin: 0 }}>
            Ingresá con Google o correo para registrar tu asistencia, ver tu perfil y tu progreso.
          </p>
          <button className="btn primary" style={{ width: "100%", marginTop: 14 }} type="button">
            Acceso del estudiante →
          </button>
        </a>

        <a
          href="/ingresar"
          className="tarjeta-login"
          style={{ display: "block", textDecoration: "none", color: "inherit", width: 300 }}
        >
          <div style={{ fontSize: 42 }}>🧑‍🏫</div>
          <h2 style={{ fontSize: 17, margin: "4px 0 6px" }}>Soy docente / administrador</h2>
          <p className="muted" style={{ margin: 0 }}>
            Panel de control: grupos, sesiones, asistencia en vivo, reportes e importación de listas.
          </p>
          <button className="btn" style={{ width: "100%", marginTop: 14 }} type="button">
            Acceso del administrador →
          </button>
        </a>
      </div>

      <p className="muted" style={{ fontSize: 12.5 }}>
        ¿Primera vez y no figurás en la lista? <a href="/acceso">Registrate aquí</a>
      </p>
    </div>
  );
}
