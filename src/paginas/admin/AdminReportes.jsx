// Reporte de ventas del administrador: totales del período, ventas por día y productos más vendidos
import { useCallback, useEffect, useState } from 'react'
import { reportesServicio } from '../../servicios/reportesServicio'
import { mensajeError } from '../../servicios/api'

function fechaLocal(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0')
  const dia = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${mes}-${dia}`
}

// Por defecto, los últimos 30 días incluyendo hoy
function rangoInicial() {
  const hoy = new Date()
  const desde = new Date(hoy)
  desde.setDate(hoy.getDate() - 29)
  return { desde: fechaLocal(desde), hasta: fechaLocal(hoy) }
}

const dinero = (valor) => `$${Number(valor).toLocaleString('es-CL')}`

function AdminReportes() {
  const [rango, setRango] = useState(rangoInicial)
  const [reporte, setReporte] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [errorFechas, setErrorFechas] = useState('')

  const consultar = useCallback(async (desde, hasta) => {
    setCargando(true)
    setError('')
    try {
      setReporte(await reportesServicio.ventas(desde, hasta))
    } catch (e) {
      setError(e.response ? mensajeError(e, 'No se pudo cargar el reporte') : 'No se pudo conectar con el servidor')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    const inicial = rangoInicial()
    consultar(inicial.desde, inicial.hasta)
  }, [consultar])

  const enviar = (e) => {
    e.preventDefault()
    if (!rango.desde || !rango.hasta) {
      setErrorFechas('Indica la fecha inicial y la final')
      return
    }
    if (rango.desde > rango.hasta) {
      setErrorFechas('La fecha inicial no puede ser posterior a la final')
      return
    }
    setErrorFechas('')
    consultar(rango.desde, rango.hasta)
  }

  const cambiar = (e) => setRango({ ...rango, [e.target.name]: e.target.value })

  const maxDia = reporte ? Math.max(...reporte.ventasPorDia.map((v) => v.total), 1) : 1
  const tarjetas = reporte
    ? [
        { titulo: 'Boletas', valor: reporte.cantidadBoletas, color: 'primary' },
        { titulo: 'Unidades vendidas', valor: reporte.unidadesVendidas, color: 'secondary' },
        { titulo: 'Total vendido', valor: dinero(reporte.totalVentas), color: 'success' },
        { titulo: 'Devuelto', valor: dinero(reporte.totalDevuelto), color: 'danger' },
        { titulo: 'Venta neta', valor: dinero(reporte.ventaNeta), color: 'dark' },
        { titulo: 'Ticket promedio', valor: dinero(reporte.ticketPromedio), color: 'info' },
      ]
    : []

  return (
    <div>
      <h1 className="mb-3">Reporte de ventas</h1>

      <form className="row g-2 align-items-end mb-3" onSubmit={enviar} noValidate>
        <div className="col-sm-4 col-md-3">
          <label className="form-label" htmlFor="desde">Desde</label>
          <input id="desde" name="desde" type="date" className="form-control" value={rango.desde} onChange={cambiar} />
        </div>
        <div className="col-sm-4 col-md-3">
          <label className="form-label" htmlFor="hasta">Hasta</label>
          <input id="hasta" name="hasta" type="date" className="form-control" value={rango.hasta} onChange={cambiar} />
        </div>
        <div className="col-sm-4 col-md-3">
          <button type="submit" className="btn btn-success" disabled={cargando}>Consultar</button>
        </div>
      </form>

      {errorFechas && <div className="alert alert-warning">{errorFechas}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {cargando && <p>Cargando reporte...</p>}

      {!cargando && reporte && (
        <>
          <p className="text-muted">{`Del ${reporte.desde} al ${reporte.hasta}`}</p>

          <div className="row g-3 mb-4">
            {tarjetas.map((t) => (
              <div className="col-sm-6 col-lg-4" key={t.titulo}>
                <div className={`card text-bg-${t.color}`}>
                  <div className="card-body">
                    <h6 className="card-title">{t.titulo}</h6>
                    <p className="display-6 mb-0">{t.valor}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {reporte.cantidadBoletas === 0 ? (
            <p className="text-muted">No hay ventas en el período seleccionado.</p>
          ) : (
            <div className="row g-4">
              <div className="col-lg-7">
                <h4>Ventas por día</h4>
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th className="text-end">Boletas</th>
                      <th className="text-end">Total</th>
                      <th style={{ width: '35%' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.ventasPorDia.map((v) => (
                      <tr key={v.fecha}>
                        <td>{v.fecha}</td>
                        <td className="text-end">{v.boletas}</td>
                        <td className="text-end">{dinero(v.total)}</td>
                        <td>
                          <div className="progress" role="presentation">
                            <div className="progress-bar bg-success" style={{ width: `${(v.total / maxDia) * 100}%` }}></div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="col-lg-5">
                <h4>Productos más vendidos</h4>
                <table className="table table-sm align-middle">
                  <thead>
                    <tr>
                      <th>Producto</th>
                      <th className="text-end">Unidades</th>
                      <th className="text-end">Monto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.productosMasVendidos.map((p) => (
                      <tr key={p.productoId}>
                        <td>{p.nombre}</td>
                        <td className="text-end">{p.unidades}</td>
                        <td className="text-end">{dinero(p.monto)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default AdminReportes
