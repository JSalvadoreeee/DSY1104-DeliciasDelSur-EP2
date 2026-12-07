// Pruebas de las reglas de devoluciones que comparten las pantallas
import {
  PLAZO_DEVOLUCION_DIAS,
  claseEstadoBoleta,
  claseEstadoDevolucion,
  comprometidas,
  dentroDelPlazo,
  disponiblesPorProducto,
  resumenProductos,
} from '../utilidades/devoluciones'

const DIA = 24 * 60 * 60 * 1000
const AHORA = new Date('2026-12-10T12:00:00').getTime()

const BOLETA = {
  id: 10,
  detalles: [
    { id: 100, cantidad: 3, producto: { id: 1 } },
    { id: 101, cantidad: 1, producto: { id: 2 } },
  ],
}

const devolucion = (estado, boletaId, productoId, cantidad) => ({
  boletaId,
  estado,
  detalles: [{ productoId, cantidad }],
})

describe('Reglas de devoluciones', () => {
  it('acepta compras dentro del plazo', () => {
    const fecha = new Date(AHORA - 3 * DIA).toISOString()
    expect(dentroDelPlazo(fecha, AHORA)).toBe(true)
  })

  it('rechaza compras fuera del plazo', () => {
    const fecha = new Date(AHORA - (PLAZO_DEVOLUCION_DIAS + 1) * DIA).toISOString()
    expect(dentroDelPlazo(fecha, AHORA)).toBe(false)
  })

  it('suma las unidades pedidas o aprobadas de la misma boleta', () => {
    const lista = [devolucion('SOLICITADA', 10, 1, 1), devolucion('APROBADA', 10, 1, 1)]
    expect(comprometidas(lista, 10)).toEqual({ 1: 2 })
  })

  it('no cuenta las devoluciones rechazadas ni las de otras boletas', () => {
    const lista = [devolucion('RECHAZADA', 10, 1, 3), devolucion('SOLICITADA', 99, 1, 2)]
    expect(comprometidas(lista, 10)).toEqual({})
  })

  it('calcula las unidades que todavía se pueden devolver por producto', () => {
    const lista = [devolucion('APROBADA', 10, 1, 2)]
    expect(disponiblesPorProducto(BOLETA, lista)).toEqual({ 1: 1, 2: 1 })
  })

  it('asigna un color distinto a cada estado de la devolución', () => {
    expect(claseEstadoDevolucion('APROBADA')).toBe('bg-success')
    expect(claseEstadoDevolucion('RECHAZADA')).toBe('bg-danger')
    expect(claseEstadoDevolucion('SOLICITADA')).toContain('bg-warning')
  })

  it('asigna un color distinto a cada estado de la boleta', () => {
    expect(claseEstadoBoleta('COMPLETADA')).toBe('bg-success')
    expect(claseEstadoBoleta('DEVOLUCION_PARCIAL')).toContain('bg-warning')
    expect(claseEstadoBoleta('DEVUELTA')).toBe('bg-secondary')
  })

  it('resume los productos de una devolución en una línea', () => {
    const detalles = [
      { cantidad: 2, productoNombre: 'Mermelada' },
      { cantidad: 1, productoNombre: 'Salsa' },
    ]
    expect(resumenProductos(detalles)).toBe('2 x Mermelada, 1 x Salsa')
  })
})
