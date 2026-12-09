import { listarParametros, listarAuditoria } from "@/lib/datos";
import { fechaHoraLocal } from "@/lib/tiempo";
import FormularioParametros from "./FormularioParametros";
import FormularioImportar from "./FormularioImportar";

export const dynamic = "force-dynamic";

export default async function PaginaSistema() {
  const params = await listarParametros();
  const auditoria = await listarAuditoria();
  const zona = params.find(p => p.clave === "zona_horaria")?.valor || "America/La_Paz";
  return (
    <>
      <div className="grid2">
        <div className="card">
          <h2>Parámetros del sistema</h2>
          <p className="muted">Política institucional: umbral de habilitación, alertas y fechas del periodo/exámenes.</p>
          <FormularioParametros params={params} />
        </div>
        <div className="card">
          <h2>Operaciones</h2>
          <p className="muted">Funciones de administración disponibles:</p>
          <ul style={{ paddingLeft: 18, lineHeight: 1.7 }}>
            <li><code>npm run dev</code> — iniciar en desarrollo</li>
            <li><code>npm run build && npm start</code> — producción</li>
            <li>Importación de la lista oficial de estudiantes desde Excel (más abajo)</li>
            <li>Copias de seguridad: Supabase → Database → Backups</li>
          </ul>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>📥 Importar lista oficial de estudiantes (Excel)</h2>
        <p className="muted">
          Sube el archivo <b>.xlsx</b> con las hojas por grupo (columnas: <i>CI · Apellidos y Nombres · Grupo ·
          Carrera · Nro. Celular · email</i>). Los grupos se crean/reutilizan con el nombre del Excel y los
          estudiantes se emparejan por <b>CI</b>: los existentes se completan con la lista oficial y quedan con
          datos bloqueados (el estudiante solo podrá actualizar celular y correo desde su portal).
        </p>
        <FormularioImportar />
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Auditoría de cambios</h2>
        <p className="muted">Registro de modificaciones manuales y operaciones sensibles.</p>
        {auditoria.length === 0 ? <p className="vacio">Sin registros de auditoría.</p> : (
          <table className="tabla">
            <thead><tr><th>Fecha</th><th>Acción</th><th>Detalle</th><th>Usuario</th></tr></thead>
            <tbody>
              {auditoria.map(a => (
                <tr key={a.id}>
                  <td>{fechaHoraLocal(a.fecha, zona)}</td>
                  <td><span className="chip info">{a.accion}</span></td>
                  <td>{a.detalle}</td>
                  <td className="muted">{a.usuario}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
