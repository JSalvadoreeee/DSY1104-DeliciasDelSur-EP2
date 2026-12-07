// Servicio de reportes (módulo ventas del gateway, recurso informes): solo lo usa el administrador
import api from './api'

export const reportesServicio = {
  // desde y hasta con formato AAAA-MM-DD; sin fechas el servidor usa los últimos 30 días
  ventas: (desde, hasta) => api.get('/ventas/informes/ventas', { params: { desde, hasta } }).then((r) => r.data),
}
