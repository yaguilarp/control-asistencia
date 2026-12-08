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
          href="/ingresar"
          className="tarjeta-login"
          style={{ display: "block", textDecoration: "none", color: "inherit", width: 300, border: "2px solid var(--primario)" }}
        >
          <div style={{ fontSize: 42 }}>🎓</div>
          <h2 style={{ fontSize: 17, margin: "4px 0 6px" }}>Soy estudiante</h2>
          <p className="muted" style={{ margin: 0 }}>
            Ingresá tu carnet (CI) para ver tu portal, el enlace de la clase virtual y tu avance de asistencia.
          </p>
          <button className="btn primary" style={{ width: "100%", marginTop: 14 }} type="button">
            Ingresar como estudiante →
          </button>
        </a>

        <a
          href="/ingresar?tab=docente"
          className="tarjeta-login"
          style={{ display: "block", textDecoration: "none", color: "inherit", width: 300 }}
        >
          <div style={{ fontSize: 42 }}>🧑‍🏫</div>
          <h2 style={{ fontSize: 17, margin: "4px 0 6px" }}>Soy docente / administrador</h2>
          <p className="muted" style={{ margin: 0 }}>
            Usuario y contraseña para el panel: grupos, sesiones, asistencia en vivo, reportes y listas.
          </p>
          <button className="btn" style={{ width: "100%", marginTop: 14 }} type="button">
            Ingresar como docente →
          </button>
        </a>
      </div>

      <p className="muted" style={{ fontSize: 12.5 }}>
        ¿Primera vez y no figurás en la lista? <a href="/acceso">Registrate aquí</a>
      </p>
    </div>
  );
}
