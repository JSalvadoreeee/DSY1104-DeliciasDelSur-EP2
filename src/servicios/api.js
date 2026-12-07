// Cliente axios único: apunta al gateway, agrega el token JWT y renueva la sesión solo cuando el token vence
import axios from 'axios'

export const CLAVE_TOKEN = 'dds_token'
export const CLAVE_REFRESH = 'dds_refresh'
export const CLAVE_SESION = 'dds_sesion'
export const EVENTO_SESION_EXPIRADA = 'dds:sesion-expirada'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8080/delicias/v1',
})

// Guarda los tokens que entrega el login o la renovación (sin token de renovación borra el anterior)
export function guardarTokens({ token, refreshToken }) {
  localStorage.setItem(CLAVE_TOKEN, token)
  if (refreshToken) localStorage.setItem(CLAVE_REFRESH, refreshToken)
  else localStorage.removeItem(CLAVE_REFRESH)
}

function cerrarPorExpiracion() {
  localStorage.removeItem(CLAVE_TOKEN)
  localStorage.removeItem(CLAVE_REFRESH)
  localStorage.removeItem(CLAVE_SESION)
  window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA))
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(CLAVE_TOKEN)
  if (token && !config._sinToken) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Si varias peticiones vencen a la vez, se renueva una sola vez y todas comparten el resultado
let renovacion = null

function renovarTokens() {
  if (!renovacion) {
    const refreshToken = localStorage.getItem(CLAVE_REFRESH)
    renovacion = api
      .post('/cuentas/acceso/refresh', { refreshToken }, { _sinToken: true })
      .then((respuesta) => {
        guardarTokens(respuesta.data)
        return respuesta.data.token
      })
      .finally(() => {
        renovacion = null
      })
  }
  return renovacion
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config
    const url = config?.url || ''
    const esAcceso = url.includes('/cuentas/acceso/')

    if (error.response?.status === 401 && config && !esAcceso) {
      if (!config._reintento && localStorage.getItem(CLAVE_REFRESH)) {
        config._reintento = true
        let token
        try {
          // Si otra petición ya renovó el token, se usa el nuevo sin volver a pedirlo
          const tokenUsado = String(config.headers?.Authorization || '').replace('Bearer ', '')
          const tokenActual = localStorage.getItem(CLAVE_TOKEN)
          token = tokenActual && tokenActual !== tokenUsado ? tokenActual : await renovarTokens()
        } catch (errorRenovacion) {
          // Sin respuesta del servidor (sin conexión) se conserva la sesión; si el servidor la rechazó, se cierra
          if (errorRenovacion.response) cerrarPorExpiracion()
          return Promise.reject(error)
        }
        config.headers.Authorization = `Bearer ${token}`
        return api(config)
      }
      cerrarPorExpiracion()
    }
    return Promise.reject(error)
  }
)

export function mensajeError(error, porDefecto = 'No se pudo completar la operación') {
  return error.response?.data?.mensaje || porDefecto
}

export default api
