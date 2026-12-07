// Compras del cliente: permite solicitar devoluciones y seguir su estado (el administrador las aprueba o rechaza)
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { boletasServicio } from '../../servicios/boletasServicio'
import { devolucionesServicio } from '../../servicios/devolucionesServicio'
import { mensajeError } from '../../servicios/api'
import {
  PLAZO_DEVOLUCION_DIAS,
  claseEstadoBoleta,
  claseEstadoDevolucion,
  dentroDelPlazo,
  disponiblesPorProducto,
  resumenProductos,
} from '../../utilidades/devoluciones'

function textoError(e, porDefecto) {
  return e.response ? mensajeError(e, porDefecto) : 'No se pudo conectar con el servidor'
}

const dinero = (valor) => `$${Number(valor).toLocaleString('es-CL')}`

export default function MisCompras() {
  const [boletas, setBoletas] = useState([])
  const [devoluciones, setDevoluciones] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [abierta, setAbierta] = useState(null)
  const [cantidades, setCantidades] = useState({})
  const [motivo, setMotivo] = useState('')
  const [errorForm, setErrorForm] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const [compras, solicitudes] = await Promise.all([
        boletasServicio.misBoletas(),
        devolucionesServicio.misDevoluciones(),
      ])
      setBoletas(compras)
      setDevoluciones(solicitudes)
      setError('')
    } catch (e) {
      setError(textoError(e, 'No se pudieron cargar tus compras'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    cargar()
  }, [cargar])

  const abrirFormulario = (boleta) => {
    setAbierta(boleta.id)
    setCantidades({})
    setMotivo('')
    setErrorForm('')
    setMensaje('')
  }

  const cerrarFormulario = () => {
    setAbierta(null)
    setErrorForm('')
  }

  const cambiarCantidad = (productoId, valor) => {
    setCantidades((prev) => ({ ...prev, [productoId]: valor }))
  }

  const enviar = async (e, boleta, disponibles) => {
    e.preventDefault()
    setErrorForm('')

    const items = boleta.detalles
      .map((d) => ({ productoId: d.producto.id, cantidad: Number(cantidades[d.producto.id] || 0) }))
      .filter((item) => item.cantidad > 0)

    if (items.length === 0) {
      setErrorForm('Indica al menos un producto a devolver')
      return
    }
    if (items.some((item) => item.cantidad > (disponibles[item.productoId] ?? 0))) {
      setErrorForm('Revisa las cantidades: superan lo que puedes devolver')
      return
    }
    if (motivo.trim().length < 5) {
      setErrorForm('El motivo debe tener al menos 5 caracteres')
      return
    }

    setEnviando(true)
    try {
      await devolucionesServicio.solicitar({ boletaId: boleta.id, motivo: motivo.trim(), items })
      setMensaje('Tu solicitud de devolución fue enviada. Te avisaremos cuando sea revisada.')
      cerrarFormulario()
      await cargar()
    } catch (err) {
      setErrorForm(textoError(err, 'No se pudo enviar la solicitud'))
    } finally {
      setEnviando(false)
    }
  }

  const retirar = async (devolucion) => {
    if (!window.confirm(`¿Retirar la solicitud N° ${devolucion.id}?`)) return
    setMensaje('')
    try {
      await devolucionesServicio.cancelar(devolucion.id)
      setMensaje('La solicitud fue retirada')
      await cargar()
    } catch (err) {
      setError(textoError(err, 'No se pudo retirar la solicitud'))
    }
  }

  return (
    <div>
      <h1 className="text-success mb-3">Mis compras</h1>

      {error && <div className="alert alert-danger">{error}</div>}
      {mensaje && <div className="alert alert-success">{mensaje}</div>}

      {cargando ? (
        <p>Cargando tus compras...</p>
      ) : (
        <>
          {boletas.length === 0 && (
            <p className="text-muted">
              Todavía no tienes compras. <Link to="/productos">Ir a la tienda</Link>
            </p>
          )}

          {boletas.map((b) => {
            const disponibles = disponiblesPorProducto(b, devoluciones)
            const hayDisponibles = Object.values(disponibles).some((n) => n > 0)
            const enPlazo = dentroDelPlazo(b.fecha)

            return (
              <div className="card mb-3" key={b.id}>
                <div className="card-header d-flex justify-content-between align-items-center">
                  <span>
                    <strong>{`Boleta N° ${b.id}`}</strong> - {new Date(b.fecha).toLocaleString('es-CL')}
                  </span>
                  <span className={`badge ${claseEstadoBoleta(b.estado)}`}>{b.estado}</span>
                </div>

                <ul className="list-group list-group-flush">
                  {b.detalles.map((d) => (
                    <li className="list-group-item d-flex justify-content-between" key={d.id}>
                      <span>{`${d.cantidad} x ${d.producto?.nombre}`}</span>
                      <span>{dinero(d.subtotal)}</span>
                    </li>
                  ))}
                </ul>

                <div className="card-footer">
                  <div className="d-flex justify-content-between align-items-center">
                    <strong>{`Total: ${dinero(b.total)}`}</strong>
                    {abierta !== b.id && enPlazo && hayDisponibles && (
                      <button className="btn btn-outline-primary btn-sm" onClick={() => abrirFormulario(b)}>
                        Solicitar devolución
                      </button>
                    )}
                    {!enPlazo && (
                      <small className="text-muted">{`Fuera de plazo (${PLAZO_DEVOLUCION_DIAS} días)`}</small>
                    )}
                    {enPlazo && !hayDisponibles && (
                      <small className="text-muted">Sin unidades disponibles para devolver</small>
                    )}
                  </div>

                  {abierta === b.id && (
                    <form className="mt-3" onSubmit={(e) => enviar(e, b, disponibles)} noValidate>
                      <h6>Solicitar devolución</h6>
                      <div className="row g-2 mb-2">
                        {b.detalles
                          .filter((d) => disponibles[d.producto.id] > 0)
                          .map((d) => (
                            <div className="col-md-6" key={d.id}>
                              <label className="form-label" htmlFor={`cant-${b.id}-${d.producto.id}`}>
                                {`${d.producto.nombre} (máx. ${disponibles[d.producto.id]})`}
                              </label>
                              <input
                                id={`cant-${b.id}-${d.producto.id}`}
                                type="number"
                                min="0"
                                max={disponibles[d.producto.id]}
                                className="form-control"
                                value={cantidades[d.producto.id] ?? ''}
                                onChange={(e) => cambiarCantidad(d.producto.id, e.target.value)}
                              />
                            </div>
                          ))}
                      </div>
                      <label className="form-label" htmlFor={`motivo-${b.id}`}>Motivo</label>
                      <textarea
                        id={`motivo-${b.id}`}
                        className="form-control mb-2"
                        rows="2"
                        value={motivo}
                        onChange={(e) => setMotivo(e.target.value)}
                      />
                      {errorForm && <div className="alert alert-danger py-2">{errorForm}</div>}
                      <button type="submit" className="btn btn-primary btn-sm me-2" disabled={enviando}>
                        {enviando ? 'Enviando...' : 'Enviar solicitud'}
                      </button>
                      <button type="button" className="btn btn-outline-secondary btn-sm" onClick={cerrarFormulario}>
                        Cancelar
                      </button>
                    </form>
                  )}
                </div>
              </div>
            )
          })}

          <h2 className="h4 mt-4">Mis devoluciones</h2>
          {devoluciones.length === 0 ? (
            <p className="text-muted">No has solicitado devoluciones.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle">
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Boleta</th>
                    <th>Productos</th>
                    <th>Reembolso</th>
                    <th>Estado</th>
                    <th>Respuesta</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {devoluciones.map((d) => (
                    <tr key={d.id}>
                      <td>{d.id}</td>
                      <td>{d.boletaId}</td>
                      <td>{resumenProductos(d.detalles)}</td>
                      <td>{dinero(d.montoReembolso)}</td>
                      <td><span className={`badge ${claseEstadoDevolucion(d.estado)}`}>{d.estado}</span></td>
                      <td>{d.respuesta || '-'}</td>
                      <td className="text-end">
                        {d.estado === 'SOLICITADA' && (
                          <button className="btn btn-outline-danger btn-sm" onClick={() => retirar(d)}>
                            Retirar solicitud
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  )
}
