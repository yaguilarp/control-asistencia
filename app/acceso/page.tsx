import FormularioRegistro from "./FormularioRegistro";

export default function PaginaAcceso() {
  return (
    <div className="centrado">
      <div className="registro-card">
        <div style={{ padding: "14px 28px 4px" }}>
          <h1>🎓 Registro de estudiante — Control de Asistencia</h1>
          <p className="muted" style={{ margin: "2px 0 0" }}>
            Completa tus datos personales. Luego podrás crear tu cuenta con tu cédula y celular
            e ingresar con Google o correo electrónico.
          </p>
        </div>
        <div style={{ padding: "10px 28px 16px" }}>
          <FormularioRegistro />
        </div>
        <div style={{ padding: "10px 28px 18px", borderTop: "1px solid var(--borde)" }}>
          <span className="muted">¿Ya eres usuario? <a href="/ingresar">Inicia sesión aquí</a></span>
        </div>
      </div>
    </div>
  );
}
