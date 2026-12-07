// Servicio de devoluciones (módulo ventas del gateway, recurso postventa): el cliente solicita y el administrador resuelve
import api from './api'

export const devolucionesServicio = {
  solicitar: (datos) => api.post('/ventas/postventa', datos).then((r) => r.data),
  misDevoluciones: () => api.get('/ventas/postventa/propias').then((r) => r.data),
  listar: () => api.get('/ventas/postventa').then((r) => r.data),
  obtener: (id) => api.get(`/ventas/postventa/${id}`).then((r) => r.data),
  aprobar: (id) => api.put(`/ventas/postventa/${id}/aprobar`).then((r) => r.data),
  rechazar: (id, respuesta) => api.put(`/ventas/postventa/${id}/rechazar`, { respuesta }).then((r) => r.data),
  cancelar: (id) => api.delete(`/ventas/postventa/${id}`),
}
