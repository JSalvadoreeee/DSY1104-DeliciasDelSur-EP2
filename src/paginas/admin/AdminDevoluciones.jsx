// Devoluciones solicitadas por los clientes: el administrador las aprueba (repone el stock) o las rechaza con un motivo
import { useEffect, useState } from 'react'
import { devolucionesServicio } from '../../servicios/devolucionesServicio'
import { mensajeError } from '../../servicios/api'
import { claseEstadoDevolucion, resumenProductos } from '../../utilidades/devoluciones'

const ESTADOS = ['TODAS', 'SOLICITADA', 'APROBADA', 'RECHAZADA']

function textoError(e, porDefecto) {
  return e.response ? mensajeError(e, porDefecto) : 'No se pudo conectar con el servidor'
}

const dinero = (valor) => `$${Number(valor).toLocaleString('es-CL')}`

function AdminDevoluciones() {
  const [devoluciones, setDevoluciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [filtro, setFiltro] = useState('TODAS')
  const [rechazandoId, setRechazandoId] = useState(null)
  const [motivo, setMotivo] = useState('')
  const [errorMotivo, setErrorMotivo] = useState('')
  const [procesando, setProcesando] = useState(false)

  useEffect(() => {
    devolucionesServicio
      .listar()
      .then(setDevoluciones)
      .catch((e) => setError(textoError(e, 'No se pudieron cargar las devoluciones')))
      .finally(() => setCargando(false))
  }, [])

  const reemplazar = (actualizada) => {
    setDevoluciones((prev) => prev.map((d) => (d.id === actualizada.id ? actualizada : d)))
  }

  const aprobar = async (devolucion) => {
    if (!window.confirm(`¿Aprobar la devolución N° ${devolucion.id}? Se repondrá el stock de los productos.`)) return
    setError('')
    setMensaje('')
    setProcesando(true)
    try {
      reemplazar(await devolucionesServicio.aprobar(devolucion.id))
      setMensaje(`La devolución N° ${devolucion.id} fue aprobada y el stock quedó repuesto`)
    } catch (e) {
      setError(textoError(e, 'No se pudo aprobar la devolución'))
    } finally {
      setProcesando(false)
    }
  }

  const empezarRechazo = (devolucion) => {
    setRechazandoId(devolucion.id)
    setMotivo('')
    setErrorMotivo('')
    setMensaje('')
  }

  const rechazar = async (devolucion) => {
    if (!motivo.trim()) {
      setErrorMotivo('Debes indicar el motivo del rechazo')
      return
    }
    setError('')
    setProcesando(true)
    try {
      reemplazar(await devolucionesServicio.rechazar(devolucion.id, motivo.trim()))
      setMensaje(`La devolución N° ${devolucion.id} fue rechazada`)
      setRechazandoId(null)
    } catch (e) {
      setError(textoError(e, 'No se pudo rechazar la devolución'))
    } finally {
      setProcesando(false)
    }
  }

  const visibles = devoluciones.filter((d) => filtro === 'TODAS' || d.estado === filtro)

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="mb-0">Devoluciones</h1>
        <div>
          <label className="form-label me-2 mb-0" htmlFor="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            className="form-select d-inline-block w-auto"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            {ESTADOS.map((estado) => (
              <option key={estado} value={estado}>{estado}</option>
            ))}
          </select>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      {cargando ? (
        <p>Cargando devoluciones...</p>
      ) : (
        <div className="table-responsive">
          <table className="table table-striped align-middle">
            <thead>
              <tr>
                <th>N°</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Boleta</th>
                <th>Productos</th>
                <th>Motivo</th>
                <th>Reembolso</th>
                <th>Estado</th>
                <th className="text-end">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((d) => (
                <FilaDevolucion
                  key={d.id}
                  devolucion={d}
                  rechazando={rechazandoId === d.id}
                  motivo={motivo}
                  errorMotivo={errorMotivo}
                  procesando={procesando}
                  onAprobar={() => aprobar(d)}
                  onEmpezarRechazo={() => empezarRechazo(d)}
                  onCambiarMotivo={setMotivo}
                  onConfirmarRechazo={() => rechazar(d)}
                  onCancelarRechazo={() => setRechazandoId(null)}
                />
              ))}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan="9" className="text-center text-muted">No hay devoluciones para mostrar.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function FilaDevolucion({
  devolucion: d,
  rechazando,
  motivo,
  errorMotivo,
  procesando,
  onAprobar,
  onEmpezarRechazo,
  onCambiarMotivo,
  onConfirmarRechazo,
  onCancelarRechazo,
}) {
  return (
    <>
      <tr>
        <td>{d.id}</td>
        <td>{new Date(d.fecha).toLocaleString('es-CL')}</td>
        <td>{d.clienteNombre}</td>
        <td>{d.boletaId}</td>
        <td>{resumenProductos(d.detalles)}</td>
        <td>{d.motivo}</td>
        <td>{dinero(d.montoReembolso)}</td>
        <td>
          <span className={`badge ${claseEstadoDevolucion(d.estado)}`}>{d.estado}</span>
          {d.respuesta && <div className="small text-muted">{d.respuesta}</div>}
        </td>
        <td className="text-end">
          {d.estado === 'SOLICITADA' && (
            <>
              <button className="btn btn-success btn-sm me-2" onClick={onAprobar} disabled={procesando}>
                Aprobar
              </button>
              <button className="btn btn-outline-danger btn-sm" onClick={onEmpezarRechazo} disabled={procesando}>
                Rechazar
              </button>
            </>
          )}
        </td>
      </tr>
      {rechazando && (
        <tr>
          <td colSpan="9">
            <label className="form-label" htmlFor={`motivo-rechazo-${d.id}`}>Motivo del rechazo</label>
            <textarea
              id={`motivo-rechazo-${d.id}`}
              className={`form-control mb-2 ${errorMotivo ? 'is-invalid' : ''}`}
              rows="2"
              value={motivo}
              onChange={(e) => onCambiarMotivo(e.target.value)}
            />
            {errorMotivo && <div className="invalid-feedback d-block mb-2">{errorMotivo}</div>}
            <button className="btn btn-danger btn-sm me-2" onClick={onConfirmarRechazo} disabled={procesando}>
              Confirmar rechazo
            </button>
            <button className="btn btn-outline-secondary btn-sm" onClick={onCancelarRechazo}>
              Cancelar
            </button>
          </td>
        </tr>
      )}
    </>
  )
}

export default AdminDevoluciones
