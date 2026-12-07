// Servicio de boletas (módulo ventas del gateway, recurso pedidos): el cliente compra, el administrador y el vendedor consultan
import api from './api'

export const boletasServicio = {
  crear: (items) => api.post('/ventas/pedidos', { items }).then((r) => r.data),
  misBoletas: () => api.get('/ventas/pedidos/propios').then((r) => r.data),
  listar: () => api.get('/ventas/pedidos').then((r) => r.data),
  obtener: (id) => api.get(`/ventas/pedidos/${id}`).then((r) => r.data),
}