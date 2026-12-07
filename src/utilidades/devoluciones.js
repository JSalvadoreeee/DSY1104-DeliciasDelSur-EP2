// Reglas y ayudas de devoluciones compartidas por las pantallas del cliente y del administrador

// Días desde la compra durante los cuales se puede pedir una devolución (el servidor aplica la misma regla)
export const PLAZO_DEVOLUCION_DIAS = 10

const MS_POR_DIA = 24 * 60 * 60 * 1000

export function dentroDelPlazo(fecha, ahora = Date.now()) {
  return ahora - new Date(fecha).getTime() <= PLAZO_DEVOLUCION_DIAS * MS_POR_DIA
}

// Unidades de cada producto de una boleta que ya están pedidas o aprobadas (las rechazadas no cuentan)
export function comprometidas(devoluciones, boletaId) {
  const total = {}
  devoluciones
    .filter((d) => d.boletaId === boletaId && d.estado !== 'RECHAZADA')
    .forEach((d) => {
      d.detalles.forEach((x) => {
        total[x.productoId] = (total[x.productoId] ?? 0) + x.cantidad
      })
    })
  return total
}

// Unidades que todavía se pueden devolver de cada producto de una boleta
export function disponiblesPorProducto(boleta, devoluciones) {
  const usadas = comprometidas(devoluciones, boleta.id)
  const disponibles = {}
  boleta.detalles.forEach((d) => {
    disponibles[d.producto.id] = d.cantidad - (usadas[d.producto.id] ?? 0)
  })
  return disponibles
}

export function claseEstadoDevolucion(estado) {
  if (estado === 'APROBADA') return 'bg-success'
  if (estado === 'RECHAZADA') return 'bg-danger'
  return 'bg-warning text-dark'
}

export function claseEstadoBoleta(estado) {
  if (estado === 'DEVUELTA') return 'bg-secondary'
  if (estado === 'DEVOLUCION_PARCIAL') return 'bg-warning text-dark'
  return 'bg-success'
}

export function resumenProductos(detalles) {
  return detalles.map((d) => `${d.cantidad} x ${d.productoNombre}`).join(', ')
}
