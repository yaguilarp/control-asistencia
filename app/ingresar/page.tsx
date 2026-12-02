import FormularioLogin from "./FormularioLogin";

export default function PaginaIngresar() {
  return (
    <div className="centrado">
      <div className="tarjeta-login">
        <h1>🎓 Control de Asistencia</h1>
        <p className="muted">Acceso del administrador</p>
        <FormularioLogin />
        <p className="muted" style={{ marginTop: 12 }}>
          ¿Estudiante nuevo? <a href="/acceso">Registra tus datos aquí</a>
        </p>
      </div>
    </div>
  );
}
