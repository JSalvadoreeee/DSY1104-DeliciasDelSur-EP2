// Pruebas del cliente HTTP: el token se renueva solo cuando el servidor responde 401
import { AxiosError } from 'axios'
import api, {
  CLAVE_REFRESH,
  CLAVE_SESION,
  CLAVE_TOKEN,
  EVENTO_SESION_EXPIRADA,
  mensajeError,
} from '../servicios/api'

function responder(config, status, data = {}) {
  const respuesta = { data, status, statusText: '', headers: {}, config }
  if (status < 400) return Promise.resolve(respuesta)
  return Promise.reject(new AxiosError('fallo', 'ERR_BAD_REQUEST', config, null, respuesta))
}

function limpiarAlmacenamiento() {
  localStorage.removeItem(CLAVE_TOKEN)
  localStorage.removeItem(CLAVE_REFRESH)
  localStorage.removeItem(CLAVE_SESION)
}

describe('Cliente HTTP con renovación de token', () => {
  let adaptadorOriginal
  let llamadas
  let sesionExpirada

  const marcarExpiracion = () => {
    sesionExpirada = true
  }

  // Simula el servidor: el token "viejo" está vencido y solo el "nuevo" es aceptado
  function usarServidor({ refrescoOk = true, refrescoSinRed = false } = {}) {
    api.defaults.adapter = (config) => {
      llamadas.push({ url: config.url, autorizacion: config.headers.Authorization })
      if (config.url === '/cuentas/acceso/refresh') {
        if (refrescoSinRed) return Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config))
        return refrescoOk
          ? responder(config, 200, { token: 'nuevo', refreshToken: 'refresh-nuevo' })
          : responder(config, 401)
      }
      if (config.headers.Authorization === 'Bearer nuevo') return responder(config, 200, { ok: true })
      return responder(config, 401)
    }
  }

  beforeEach(() => {
    adaptadorOriginal = api.defaults.adapter
    llamadas = []
    sesionExpirada = false
    localStorage.setItem(CLAVE_TOKEN, 'viejo')
    localStorage.setItem(CLAVE_REFRESH, 'refresh-viejo')
    localStorage.setItem(CLAVE_SESION, '{}')
    window.addEventListener(EVENTO_SESION_EXPIRADA, marcarExpiracion)
  })

  afterEach(() => {
    api.defaults.adapter = adaptadorOriginal
    window.removeEventListener(EVENTO_SESION_EXPIRADA, marcarExpiracion)
    limpiarAlmacenamiento()
  })

  it('renueva el token y repite la petición cuando el servidor responde 401', async () => {
    usarServidor()

    const respuesta = await api.get('/catalogo/articulos')

    expect(respuesta.data.ok).toBe(true)
    expect(localStorage.getItem(CLAVE_TOKEN)).toBe('nuevo')
    expect(localStorage.getItem(CLAVE_REFRESH)).toBe('refresh-nuevo')
    expect(llamadas.map((l) => l.url)).toEqual([
      '/catalogo/articulos',
      '/cuentas/acceso/refresh',
      '/catalogo/articulos',
    ])
    expect(sesionExpirada).toBe(false)
  })

  it('la petición de renovación no lleva el token vencido', async () => {
    usarServidor()

    await api.get('/catalogo/articulos')

    expect(llamadas[0].autorizacion).toBe('Bearer viejo')
    expect(llamadas[1].autorizacion).toBeUndefined()
    expect(llamadas[2].autorizacion).toBe('Bearer nuevo')
  })

  it('cierra la sesión si el servidor rechaza el token de renovación', async () => {
    usarServidor({ refrescoOk: false })

    await expectAsync(api.get('/catalogo/articulos')).toBeRejected()

    expect(localStorage.getItem(CLAVE_TOKEN)).toBeNull()
    expect(localStorage.getItem(CLAVE_REFRESH)).toBeNull()
    expect(localStorage.getItem(CLAVE_SESION)).toBeNull()
    expect(sesionExpirada).toBe(true)
  })

  it('cierra la sesión sin intentar renovar cuando no hay token de renovación', async () => {
    localStorage.removeItem(CLAVE_REFRESH)
    usarServidor()

    await expectAsync(api.get('/catalogo/articulos')).toBeRejected()

    expect(llamadas.length).toBe(1)
    expect(sesionExpirada).toBe(true)
  })

  it('conserva la sesión si no hay conexión al intentar renovar', async () => {
    usarServidor({ refrescoSinRed: true })

    await expectAsync(api.get('/catalogo/articulos')).toBeRejected()

    expect(localStorage.getItem(CLAVE_TOKEN)).toBe('viejo')
    expect(sesionExpirada).toBe(false)
  })

  it('un login con credenciales incorrectas no intenta renovar ni cierra la sesión', async () => {
    api.defaults.adapter = (config) => {
      llamadas.push({ url: config.url })
      return responder(config, 401, { mensaje: 'Correo o contraseña incorrectos' })
    }

    await expectAsync(api.post('/cuentas/acceso/login', {})).toBeRejected()

    expect(llamadas.length).toBe(1)
    expect(localStorage.getItem(CLAVE_TOKEN)).toBe('viejo')
    expect(sesionExpirada).toBe(false)
  })

  it('varias peticiones que vencen a la vez renuevan el token una sola vez', async () => {
    usarServidor()

    await Promise.all([api.get('/catalogo/articulos'), api.get('/catalogo/rubros'), api.get('/ventas/pedidos')])

    const renovaciones = llamadas.filter((l) => l.url === '/cuentas/acceso/refresh')
    expect(renovaciones.length).toBe(1)
    expect(localStorage.getItem(CLAVE_TOKEN)).toBe('nuevo')
  })

  it('no repite indefinidamente: si la petición vuelve a dar 401 con el token nuevo, cierra la sesión', async () => {
    api.defaults.adapter = (config) => {
      llamadas.push({ url: config.url })
      if (config.url === '/cuentas/acceso/refresh') {
        return responder(config, 200, { token: 'nuevo', refreshToken: 'refresh-nuevo' })
      }
      return responder(config, 401)
    }

    await expectAsync(api.get('/ventas/pedidos')).toBeRejected()

    expect(llamadas.length).toBe(3)
    expect(sesionExpirada).toBe(true)
  })
})

describe('mensajeError', () => {
  it('usa el mensaje que entrega el servidor', () => {
    expect(mensajeError({ response: { data: { mensaje: 'Stock insuficiente' } } })).toBe('Stock insuficiente')
  })

  it('usa el texto por defecto cuando el servidor no entrega mensaje', () => {
    expect(mensajeError({}, 'Algo falló')).toBe('Algo falló')
  })
})
