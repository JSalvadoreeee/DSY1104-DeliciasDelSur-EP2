// Pruebas de los servicios: el frontend solo usa las rutas con máscara del gateway y los verbos HTTP correctos
import api from '../servicios/api'
import { autenticacionServicio } from '../servicios/autenticacionServicio'
import { productosServicio } from '../servicios/productosServicio'
import { categoriasServicio } from '../servicios/categoriasServicio'
import { usuariosServicio } from '../servicios/usuariosServicio'
import { boletasServicio } from '../servicios/boletasServicio'
import { devolucionesServicio } from '../servicios/devolucionesServicio'
import { reportesServicio } from '../servicios/reportesServicio'

const PRODUCTO = { id: 1, nombre: 'Salsa', precio: 1000, stock: 5, oferta: 0 }

describe('Servicios con rutas enmascaradas', () => {
  let espias

  beforeEach(() => {
    espias = {
      get: spyOn(api, 'get').and.resolveTo({ data: [] }),
      post: spyOn(api, 'post').and.resolveTo({ data: PRODUCTO }),
      put: spyOn(api, 'put').and.resolveTo({ data: PRODUCTO }),
      delete: spyOn(api, 'delete').and.resolveTo({ data: null }),
    }
  })

  const ruta = (verbo) => espias[verbo].calls.mostRecent().args[0]

  it('productos usan catalogo/articulos con los cuatro verbos', async () => {
    await productosServicio.listar()
    expect(ruta('get')).toBe('/catalogo/articulos')
    await productosServicio.crear({})
    expect(ruta('post')).toBe('/catalogo/articulos')
    await productosServicio.actualizar(7, {})
    expect(ruta('put')).toBe('/catalogo/articulos/7')
    await productosServicio.eliminar(7)
    expect(ruta('delete')).toBe('/catalogo/articulos/7')
  })

  it('categorías usan catalogo/rubros con los cuatro verbos', async () => {
    await categoriasServicio.listar()
    expect(ruta('get')).toBe('/catalogo/rubros')
    await categoriasServicio.crear({})
    expect(ruta('post')).toBe('/catalogo/rubros')
    await categoriasServicio.actualizar(3, {})
    expect(ruta('put')).toBe('/catalogo/rubros/3')
    await categoriasServicio.eliminar(3)
    expect(ruta('delete')).toBe('/catalogo/rubros/3')
  })

  it('usuarios usan cuentas/personas con los cuatro verbos', async () => {
    await usuariosServicio.listar()
    expect(ruta('get')).toBe('/cuentas/personas')
    await usuariosServicio.crear({})
    expect(ruta('post')).toBe('/cuentas/personas')
    await usuariosServicio.actualizar(2, {})
    expect(ruta('put')).toBe('/cuentas/personas/2')
    await usuariosServicio.eliminar(2)
    expect(ruta('delete')).toBe('/cuentas/personas/2')
  })

  it('boletas usan ventas/pedidos y la ruta propios para las compras del cliente', async () => {
    await boletasServicio.listar()
    expect(ruta('get')).toBe('/ventas/pedidos')
    await boletasServicio.misBoletas()
    expect(ruta('get')).toBe('/ventas/pedidos/propios')
    await boletasServicio.obtener(4)
    expect(ruta('get')).toBe('/ventas/pedidos/4')
    await boletasServicio.crear([{ productoId: 1, cantidad: 2 }])
    expect(ruta('post')).toBe('/ventas/pedidos')
    expect(espias.post.calls.mostRecent().args[1]).toEqual({ items: [{ productoId: 1, cantidad: 2 }] })
  })

  it('devoluciones usan ventas/postventa: POST solicita, PUT resuelve y DELETE retira', async () => {
    await devolucionesServicio.solicitar({ boletaId: 1 })
    expect(ruta('post')).toBe('/ventas/postventa')
    await devolucionesServicio.misDevoluciones()
    expect(ruta('get')).toBe('/ventas/postventa/propias')
    await devolucionesServicio.listar()
    expect(ruta('get')).toBe('/ventas/postventa')
    await devolucionesServicio.aprobar(9)
    expect(ruta('put')).toBe('/ventas/postventa/9/aprobar')
    await devolucionesServicio.rechazar(9, 'Producto usado')
    expect(ruta('put')).toBe('/ventas/postventa/9/rechazar')
    expect(espias.put.calls.mostRecent().args[1]).toEqual({ respuesta: 'Producto usado' })
    await devolucionesServicio.cancelar(9)
    expect(ruta('delete')).toBe('/ventas/postventa/9')
  })

  it('el reporte de ventas usa ventas/informes y envía las fechas como parámetros', async () => {
    await reportesServicio.ventas('2026-11-01', '2026-11-30')
    expect(ruta('get')).toBe('/ventas/informes/ventas')
    expect(espias.get.calls.mostRecent().args[1]).toEqual({ params: { desde: '2026-11-01', hasta: '2026-11-30' } })
  })

  it('la autenticación usa cuentas/acceso, y la renovación no lleva el token vencido', async () => {
    await autenticacionServicio.login('a@b.cl', 'clave1234')
    expect(ruta('post')).toBe('/cuentas/acceso/login')
    await autenticacionServicio.registro({})
    expect(ruta('post')).toBe('/cuentas/acceso/registro')
    await autenticacionServicio.renovar('refresh-token')
    expect(ruta('post')).toBe('/cuentas/acceso/refresh')
    expect(espias.post.calls.mostRecent().args[1]).toEqual({ refreshToken: 'refresh-token' })
    expect(espias.post.calls.mostRecent().args[2]._sinToken).toBe(true)
  })

  it('ninguna ruta expone los nombres reales del backend', async () => {
    await productosServicio.listar()
    await categoriasServicio.listar()
    await usuariosServicio.listar()
    await boletasServicio.listar()
    await boletasServicio.misBoletas()
    await devolucionesServicio.listar()
    await reportesServicio.ventas()
    await autenticacionServicio.login('a@b.cl', 'x')

    const usadas = [...espias.get.calls.allArgs(), ...espias.post.calls.allArgs()].map((args) => args[0])
    const reales = /^\/(productos|categorias|boletas|usuarios|auth|devoluciones|reportes)/
    expect(usadas.filter((u) => reales.test(u))).toEqual([])
  })
})
