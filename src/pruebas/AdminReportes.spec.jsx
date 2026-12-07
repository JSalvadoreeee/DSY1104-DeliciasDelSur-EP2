// Pruebas del reporte de ventas: totales, rango de fechas por defecto, validación del rango y casos sin datos
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import AdminReportes from '../paginas/admin/AdminReportes'
import { reportesServicio } from '../servicios/reportesServicio'

const REPORTE = {
  desde: '2026-11-01',
  hasta: '2026-11-30',
  cantidadBoletas: 3,
  unidadesVendidas: 6,
  totalVentas: 11800,
  totalDevuelto: 2000,
  ventaNeta: 9800,
  ticketPromedio: 3933,
  ventasPorDia: [
    { fecha: '2026-11-10', boletas: 2, total: 7800 },
    { fecha: '2026-11-12', boletas: 1, total: 4000 },
  ],
  productosMasVendidos: [
    { productoId: 1, nombre: 'Mermelada', unidades: 5, monto: 10000 },
    { productoId: 2, nombre: 'Salsa', unidades: 1, monto: 1800 },
  ],
}

const REPORTE_VACIO = {
  ...REPORTE,
  cantidadBoletas: 0,
  unidadesVendidas: 0,
  totalVentas: 0,
  totalDevuelto: 0,
  ventaNeta: 0,
  ticketPromedio: 0,
  ventasPorDia: [],
  productosMasVendidos: [],
}

function montar(reporte = REPORTE) {
  const ventas = spyOn(reportesServicio, 'ventas').and.resolveTo(reporte)
  render(<AdminReportes />)
  return ventas
}

describe('Reporte de ventas', () => {
  afterEach(cleanup)

  it('muestra los totales del período', async () => {
    montar()

    expect(await screen.findByText('Venta neta')).not.toBeNull()
    expect(screen.getByText('Ticket promedio')).not.toBeNull()
    expect(screen.getByText('Devuelto')).not.toBeNull()
    expect(screen.getByText(/9\.?800/)).not.toBeNull()
  })

  it('muestra las ventas por día y los productos más vendidos', async () => {
    montar()

    expect(await screen.findByText('2026-11-10')).not.toBeNull()
    expect(screen.getByText('Mermelada')).not.toBeNull()
    expect(screen.getByText('Salsa')).not.toBeNull()
  })

  it('al abrir consulta los últimos 30 días', async () => {
    const ventas = montar()
    await screen.findByText('Venta neta')

    const [desde, hasta] = ventas.calls.argsFor(0)
    expect(desde).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(hasta).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(desde <= hasta).toBe(true)
    expect(ventas.calls.count()).toBe(1)
  })

  it('consulta con el rango que escribe el administrador', async () => {
    const ventas = montar()
    await screen.findByText('Venta neta')

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-10-01' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-10-31' } })
    fireEvent.click(screen.getByText('Consultar'))

    await waitFor(() => {
      if (ventas.calls.count() < 2) throw new Error('Esperando la consulta')
    })
    expect(ventas.calls.mostRecent().args).toEqual(['2026-10-01', '2026-10-31'])
  })

  it('no consulta si la fecha inicial es posterior a la final', async () => {
    const ventas = montar()
    await screen.findByText('Venta neta')

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-01' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '2026-11-01' } })
    fireEvent.click(screen.getByText('Consultar'))

    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final')).not.toBeNull()
    expect(ventas.calls.count()).toBe(1)
  })

  it('avisa cuando no hay ventas en el período', async () => {
    montar(REPORTE_VACIO)

    expect(await screen.findByText('No hay ventas en el período seleccionado.')).not.toBeNull()
  })

  it('muestra el error del servidor si no se puede cargar el reporte', async () => {
    spyOn(reportesServicio, 'ventas').and.rejectWith({ response: { data: { mensaje: 'No tienes permisos' } } })
    render(<AdminReportes />)

    expect(await screen.findByText('No tienes permisos')).not.toBeNull()
  })

  it('avisa si no hay conexión con el servidor', async () => {
    spyOn(reportesServicio, 'ventas').and.rejectWith(new Error('Network Error'))
    render(<AdminReportes />)

    expect(await screen.findByText('No se pudo conectar con el servidor')).not.toBeNull()
  })
})
