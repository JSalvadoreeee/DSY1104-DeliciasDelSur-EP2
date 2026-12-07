// Pruebas de la pantalla de devoluciones del administrador: filtro, aprobar con confirmación y rechazar con motivo
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import AdminDevoluciones from '../paginas/admin/AdminDevoluciones'
import { devolucionesServicio } from '../servicios/devolucionesServicio'

const FECHA = new Date().toISOString()

const PENDIENTE = {
  id: 1,
  fecha: FECHA,
  estado: 'SOLICITADA',
  motivo: 'Mal estado',
  respuesta: null,
  montoReembolso: 4000,
  boletaId: 10,
  clienteNombre: 'Ana Perez',
  detalles: [{ productoId: 1, productoNombre: 'Mermelada', cantidad: 2 }],
}

const APROBADA = {
  ...PENDIENTE,
  id: 2,
  estado: 'APROBADA',
  clienteNombre: 'Luis Soto',
  detalles: [{ productoId: 2, productoNombre: 'Salsa', cantidad: 1 }],
}

function montar(lista = [PENDIENTE, APROBADA]) {
  spyOn(devolucionesServicio, 'listar').and.resolveTo(lista)
  return render(<AdminDevoluciones />)
}

async function esperarLlamada(espia) {
  await waitFor(() => {
    if (espia.calls.count() === 0) throw new Error('Esperando la llamada')
  })
}

describe('Devoluciones del administrador', () => {
  afterEach(cleanup)

  it('lista todas las devoluciones con su cliente y productos', async () => {
    montar()

    expect(await screen.findByText('Ana Perez')).not.toBeNull()
    expect(screen.getByText('Luis Soto')).not.toBeNull()
    expect(screen.getByText('2 x Mermelada')).not.toBeNull()
  })

  it('filtra las devoluciones por estado', async () => {
    montar()
    await screen.findByText('Ana Perez')

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'APROBADA' } })

    expect(screen.queryByText('Ana Perez')).toBeNull()
    expect(screen.getByText('Luis Soto')).not.toBeNull()
  })

  it('avisa cuando no hay devoluciones', async () => {
    montar([])

    expect(await screen.findByText('No hay devoluciones para mostrar.')).not.toBeNull()
  })

  it('solo ofrece aprobar o rechazar las solicitudes pendientes', async () => {
    montar()
    await screen.findByText('Ana Perez')

    expect(screen.getAllByText('Aprobar').length).toBe(1)
    expect(screen.getAllByText('Rechazar').length).toBe(1)
  })

  it('aprueba la devolución después de confirmar', async () => {
    spyOn(window, 'confirm').and.returnValue(true)
    const aprobar = spyOn(devolucionesServicio, 'aprobar').and.resolveTo({ ...PENDIENTE, estado: 'APROBADA' })
    montar()

    fireEvent.click(await screen.findByText('Aprobar'))

    await esperarLlamada(aprobar)
    expect(aprobar).toHaveBeenCalledWith(1)
    expect(await screen.findByText(/fue aprobada/)).not.toBeNull()
    expect(screen.queryByText('Aprobar')).toBeNull()
  })

  it('no aprueba si el administrador cancela la confirmación', async () => {
    spyOn(window, 'confirm').and.returnValue(false)
    const aprobar = spyOn(devolucionesServicio, 'aprobar').and.resolveTo(PENDIENTE)
    montar()

    fireEvent.click(await screen.findByText('Aprobar'))

    expect(aprobar).not.toHaveBeenCalled()
  })

  it('muestra el error del servidor si no se puede aprobar', async () => {
    spyOn(window, 'confirm').and.returnValue(true)
    spyOn(devolucionesServicio, 'aprobar').and.rejectWith({
      response: { data: { mensaje: 'La devolución ya fue aprobada y no se puede modificar' } },
    })
    montar()

    fireEvent.click(await screen.findByText('Aprobar'))

    expect(await screen.findByText('La devolución ya fue aprobada y no se puede modificar')).not.toBeNull()
  })

  it('exige un motivo para rechazar y lo envía al servidor', async () => {
    const rechazar = spyOn(devolucionesServicio, 'rechazar').and.resolveTo({
      ...PENDIENTE,
      estado: 'RECHAZADA',
      respuesta: 'Producto usado',
    })
    montar()

    fireEvent.click(await screen.findByText('Rechazar'))
    fireEvent.click(screen.getByText('Confirmar rechazo'))

    expect(await screen.findByText('Debes indicar el motivo del rechazo')).not.toBeNull()
    expect(rechazar).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Motivo del rechazo'), { target: { value: '  Producto usado  ' } })
    fireEvent.click(screen.getByText('Confirmar rechazo'))

    await esperarLlamada(rechazar)
    expect(rechazar).toHaveBeenCalledWith(1, 'Producto usado')
    expect(await screen.findByText(/fue rechazada/)).not.toBeNull()
  })

  it('permite cancelar el rechazo sin llamar al servidor', async () => {
    const rechazar = spyOn(devolucionesServicio, 'rechazar').and.resolveTo(PENDIENTE)
    montar()

    fireEvent.click(await screen.findByText('Rechazar'))
    fireEvent.click(screen.getByText('Cancelar'))

    expect(screen.queryByLabelText('Motivo del rechazo')).toBeNull()
    expect(rechazar).not.toHaveBeenCalled()
  })

  it('muestra un error si no se pueden cargar las devoluciones', async () => {
    spyOn(devolucionesServicio, 'listar').and.rejectWith({ response: { data: { mensaje: 'No tienes permisos' } } })
    render(<AdminDevoluciones />)

    expect(await screen.findByText('No tienes permisos')).not.toBeNull()
  })
})
