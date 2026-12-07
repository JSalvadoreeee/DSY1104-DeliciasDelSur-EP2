// Pruebas de Mis compras: solicitud de devolución con validaciones, plazo, unidades disponibles y retiro de solicitudes
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MisCompras from '../paginas/tienda/MisCompras'
import { boletasServicio } from '../servicios/boletasServicio'
import { devolucionesServicio } from '../servicios/devolucionesServicio'

const DIA = 24 * 60 * 60 * 1000
const haceDias = (n) => new Date(Date.now() - n * DIA).toISOString()

function boleta(fecha) {
  return {
    id: 10,
    fecha,
    total: 7800,
    estado: 'COMPLETADA',
    detalles: [
      { id: 100, cantidad: 3, precioUnitario: 2000, subtotal: 6000, producto: { id: 1, nombre: 'Mermelada' } },
      { id: 101, cantidad: 1, precioUnitario: 1800, subtotal: 1800, producto: { id: 2, nombre: 'Salsa' } },
    ],
  }
}

function devolucion(extra = {}) {
  return {
    id: 5,
    boletaId: 10,
    estado: 'SOLICITADA',
    motivo: 'Mal estado',
    respuesta: null,
    montoReembolso: 2000,
    fecha: haceDias(1),
    detalles: [{ productoId: 1, productoNombre: 'Mermelada', cantidad: 1 }],
    ...extra,
  }
}

function montar({ boletas, devoluciones = [] }) {
  spyOn(boletasServicio, 'misBoletas').and.resolveTo(boletas)
  spyOn(devolucionesServicio, 'misDevoluciones').and.resolveTo(devoluciones)
  return render(
    <MemoryRouter>
      <MisCompras />
    </MemoryRouter>
  )
}

// Espera a que un espía haya sido llamado (el expect de Jasmine no reintenta dentro de waitFor)
async function esperarLlamada(espia) {
  await waitFor(() => {
    if (espia.calls.count() === 0) throw new Error('Esperando la llamada')
  })
}

describe('Mis compras', () => {
  afterEach(cleanup)

  it('muestra las compras del cliente con sus productos y total', async () => {
    montar({ boletas: [boleta(haceDias(1))] })

    expect(await screen.findByText('Boleta N° 10')).not.toBeNull()
    expect(screen.getByText('3 x Mermelada')).not.toBeNull()
    expect(screen.getByText('1 x Salsa')).not.toBeNull()
    expect(screen.getByText(/Total: \$7\.?800/)).not.toBeNull()
  })

  it('avisa cuando el cliente todavía no tiene compras', async () => {
    montar({ boletas: [] })

    expect(await screen.findByText(/Todavía no tienes compras/)).not.toBeNull()
  })

  it('envía la solicitud de devolución con los productos, las cantidades y el motivo', async () => {
    const solicitar = spyOn(devolucionesServicio, 'solicitar').and.resolveTo({ id: 99 })
    montar({ boletas: [boleta(haceDias(1))] })

    fireEvent.click(await screen.findByText('Solicitar devolución'))
    fireEvent.change(screen.getByLabelText('Mermelada (máx. 3)'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Producto en mal estado' } })
    fireEvent.click(screen.getByText('Enviar solicitud'))

    await esperarLlamada(solicitar)
    expect(solicitar).toHaveBeenCalledWith({
      boletaId: 10,
      motivo: 'Producto en mal estado',
      items: [{ productoId: 1, cantidad: 2 }],
    })
    expect(await screen.findByText(/Tu solicitud de devolución fue enviada/)).not.toBeNull()
  })

  it('no envía la solicitud si no se indica ningún producto', async () => {
    const solicitar = spyOn(devolucionesServicio, 'solicitar').and.resolveTo({})
    montar({ boletas: [boleta(haceDias(1))] })

    fireEvent.click(await screen.findByText('Solicitar devolución'))
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Producto en mal estado' } })
    fireEvent.click(screen.getByText('Enviar solicitud'))

    expect(await screen.findByText('Indica al menos un producto a devolver')).not.toBeNull()
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('no envía la solicitud si el motivo es muy corto', async () => {
    const solicitar = spyOn(devolucionesServicio, 'solicitar').and.resolveTo({})
    montar({ boletas: [boleta(haceDias(1))] })

    fireEvent.click(await screen.findByText('Solicitar devolución'))
    fireEvent.change(screen.getByLabelText('Salsa (máx. 1)'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'mal' } })
    fireEvent.click(screen.getByText('Enviar solicitud'))

    expect(await screen.findByText('El motivo debe tener al menos 5 caracteres')).not.toBeNull()
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('no permite pedir más unidades de las que se pueden devolver', async () => {
    const solicitar = spyOn(devolucionesServicio, 'solicitar').and.resolveTo({})
    montar({ boletas: [boleta(haceDias(1))] })

    fireEvent.click(await screen.findByText('Solicitar devolución'))
    fireEvent.change(screen.getByLabelText('Salsa (máx. 1)'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Producto en mal estado' } })
    fireEvent.click(screen.getByText('Enviar solicitud'))

    expect(await screen.findByText('Revisa las cantidades: superan lo que puedes devolver')).not.toBeNull()
    expect(solicitar).not.toHaveBeenCalled()
  })

  it('muestra el error del servidor si rechaza la solicitud', async () => {
    spyOn(devolucionesServicio, 'solicitar').and.rejectWith({
      response: { data: { mensaje: 'Ya pasó el plazo para solicitar la devolución' } },
    })
    montar({ boletas: [boleta(haceDias(1))] })

    fireEvent.click(await screen.findByText('Solicitar devolución'))
    fireEvent.change(screen.getByLabelText('Salsa (máx. 1)'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Producto en mal estado' } })
    fireEvent.click(screen.getByText('Enviar solicitud'))

    expect(await screen.findByText('Ya pasó el plazo para solicitar la devolución')).not.toBeNull()
  })

  it('no ofrece devolver una compra que quedó fuera del plazo', async () => {
    montar({ boletas: [boleta(haceDias(20))] })

    expect(await screen.findByText(/Fuera de plazo/)).not.toBeNull()
    expect(screen.queryByText('Solicitar devolución')).toBeNull()
  })

  it('descuenta las unidades que ya tienen una solicitud pendiente', async () => {
    montar({
      boletas: [boleta(haceDias(1))],
      devoluciones: [devolucion({ detalles: [{ productoId: 1, productoNombre: 'Mermelada', cantidad: 3 }] })],
    })

    fireEvent.click(await screen.findByText('Solicitar devolución'))

    expect(screen.queryByLabelText(/Mermelada/)).toBeNull()
    expect(screen.getByLabelText('Salsa (máx. 1)')).not.toBeNull()
  })

  it('no ofrece devolver cuando ya se devolvieron todas las unidades', async () => {
    montar({
      boletas: [boleta(haceDias(1))],
      devoluciones: [
        devolucion({
          estado: 'APROBADA',
          detalles: [
            { productoId: 1, productoNombre: 'Mermelada', cantidad: 3 },
            { productoId: 2, productoNombre: 'Salsa', cantidad: 1 },
          ],
        }),
      ],
    })

    expect(await screen.findByText(/Sin unidades disponibles/)).not.toBeNull()
    expect(screen.queryByText('Solicitar devolución')).toBeNull()
  })

  it('lista las devoluciones con su estado', async () => {
    montar({
      boletas: [boleta(haceDias(1))],
      devoluciones: [devolucion({ estado: 'RECHAZADA', respuesta: 'El producto fue usado' })],
    })

    expect(await screen.findByText('RECHAZADA')).not.toBeNull()
    expect(screen.getByText('El producto fue usado')).not.toBeNull()
  })

  it('permite retirar una solicitud pendiente', async () => {
    spyOn(window, 'confirm').and.returnValue(true)
    const cancelar = spyOn(devolucionesServicio, 'cancelar').and.resolveTo(undefined)
    montar({ boletas: [boleta(haceDias(1))], devoluciones: [devolucion()] })

    fireEvent.click(await screen.findByText('Retirar solicitud'))

    await esperarLlamada(cancelar)
    expect(cancelar).toHaveBeenCalledWith(5)
    expect(await screen.findByText('La solicitud fue retirada')).not.toBeNull()
  })

  it('no retira la solicitud si el usuario cancela la confirmación', async () => {
    spyOn(window, 'confirm').and.returnValue(false)
    const cancelar = spyOn(devolucionesServicio, 'cancelar').and.resolveTo(undefined)
    montar({ boletas: [boleta(haceDias(1))], devoluciones: [devolucion()] })

    fireEvent.click(await screen.findByText('Retirar solicitud'))

    expect(cancelar).not.toHaveBeenCalled()
  })

  it('no ofrece retirar una solicitud que ya fue resuelta', async () => {
    montar({ boletas: [boleta(haceDias(1))], devoluciones: [devolucion({ estado: 'APROBADA' })] })

    await screen.findByText('APROBADA')
    expect(screen.queryByText('Retirar solicitud')).toBeNull()
  })

  it('muestra un error si no se pueden cargar las compras', async () => {
    spyOn(boletasServicio, 'misBoletas').and.rejectWith({ response: { data: { mensaje: 'Sesión vencida' } } })
    spyOn(devolucionesServicio, 'misDevoluciones').and.resolveTo([])
    render(
      <MemoryRouter>
        <MisCompras />
      </MemoryRouter>
    )

    expect(await screen.findByText('Sesión vencida')).not.toBeNull()
  })
})
