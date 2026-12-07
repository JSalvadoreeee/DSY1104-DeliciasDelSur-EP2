// Servicio de autenticación: login, registro y renovación del token (módulo cuentas del gateway)
import api from './api'

export const autenticacionServicio = {
  login: (correo, password) => api.post('/cuentas/acceso/login', { correo, password }).then((r) => r.data),
  registro: (datos) => api.post('/cuentas/acceso/registro', datos).then((r) => r.data),
  renovar: (refreshToken) =>
    api.post('/cuentas/acceso/refresh', { refreshToken }, { _sinToken: true }).then((r) => r.data),
}
