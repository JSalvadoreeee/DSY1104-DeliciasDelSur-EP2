// Lista de órdenes (boletas) para administrador y vendedor, con filtro por estado
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { boletasServicio } from '../../servicios/boletasServicio'
import { mensajeError } from '../../servicios/api'
import { claseEstadoBoleta } from '../../utilidades/devoluciones'

const ESTADOS = ['TODAS', 'COMPLETADA', 'DEVOLUCION_PARCIAL', 'DEVUELTA']

function AdminOrdenes() {
  const [ordenes, setOrdenes] = useState([])
  const [filtroEstado, setFiltroEstado] = useState('TODAS')
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    boletasServicio
      .listar()
      .then(setOrdenes)
      .catch((e) => setError(mensajeError(e, 'No se pudieron cargar las órdenes')))
      .finally(() => setCargando(false))
  }, [])

  if (cargando) return <p>Cargando órdenes...</p>
  if (error) return <div className="alert alert-danger">{error}</div>

  const visibles = ordenes.filter((o) => filtroEstado === 'TODAS' || o.estado === filtroEstado)

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="mb-0">Órdenes</h2>
        <div>
          <label className="form-label me-2 mb-0" htmlFor="filtro-orden-estado">Estado</label>
          <select
            id="filtro-orden-estado"
            className="form-select d-inline-block w-auto"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
          >
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>{estado}</option>
            ))}
          </select>
        </div>
      </div>

      {visibles.length === 0 ? (
        <p className="text-muted">No hay órdenes para el filtro seleccionado.</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead>
              <tr>
                <th>N°</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Total</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((o) => (
                <tr key={o.id}>
                  <td>{o.id}</td>
                  <td>{new Date(o.fecha).toLocaleString('es-CL')}</td>
                  <td>{o.usuario?.nombre}</td>
                  <td>${o.total.toLocaleString('es-CL')}</td>
                  <td><span className={`badge ${claseEstadoBoleta(o.estado)}`}>{o.estado}</span></td>
                  <td className="text-end">
                    <Link className="btn btn-outline-primary btn-sm" to={`/admin/ordenes/${o.id}`}>
                      Ver detalle
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default AdminOrdenes