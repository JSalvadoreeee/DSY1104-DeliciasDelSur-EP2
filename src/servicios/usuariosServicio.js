// Servicio de usuarios (módulo cuentas del gateway, recurso personas): solo lo usa el administrador
import api from './api'

export const usuariosServicio = {
  listar: () => api.get('/cuentas/personas').then((r) => r.data),
  obtener: (id) => api.get(`/cuentas/personas/${id}`).then((r) => r.data),
  crear: (datos) => api.post('/cuentas/personas', datos).then((r) => r.data),
  actualizar: (id, datos) => api.put(`/cuentas/personas/${id}`, datos).then((r) => r.data),
  eliminar: (id) => api.delete(`/cuentas/personas/${id}`),
}