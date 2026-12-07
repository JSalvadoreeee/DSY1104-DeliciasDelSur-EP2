// Servicio de categorías (módulo catálogo del gateway, recurso rubros): lectura pública y mantenedor del administrador
import api from './api'

export const categoriasServicio = {
  listar: () => api.get('/catalogo/rubros').then((r) => r.data),
  obtener: (id) => api.get(`/catalogo/rubros/${id}`).then((r) => r.data),
  crear: (datos) => api.post('/catalogo/rubros', datos).then((r) => r.data),
  actualizar: (id, datos) => api.put(`/catalogo/rubros/${id}`, datos).then((r) => r.data),
  eliminar: (id) => api.delete(`/catalogo/rubros/${id}`),
}