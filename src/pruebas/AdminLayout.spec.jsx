// Pruebas del menú del panel: cada rol ve solo las secciones que le corresponden
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import AdminLayout from '../paginas/admin/AdminLayout'
import { SesionProvider } from '../contexto/SesionContexto'
import { CLAVE_REFRESH, CLAVE_SESION, CLAVE_TOKEN } from '../servicios/api'

function iniciarComo(rol, nombre) {
  localStorage.setItem(CLAVE_TOKEN, `token-${rol}`)
  localStorage.setItem(CLAVE_SESION, JSON.stringify({ id: 1, nombre, correo: 'usuario@deliciasdelsur.cl', rol }))
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/admin/productos']}>
      <SesionProvider>
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="productos" element={<p>contenido</p>} />
          </Route>
        </Routes>
      </SesionProvider>
    </MemoryRouter>
  )
}

describe('Menú del panel por rol', () => {
  afterEach(() => {
    cleanup()
    localStorage.removeItem(CLAVE_TOKEN)
    localStorage.removeItem(CLAVE_REFRESH)
    localStorage.removeItem(CLAVE_SESION)
  })

  it('el administrador ve todas las secciones, incluidas devoluciones y reportes', () => {
    iniciarComo('ADMINISTRADOR', 'Admin')
    montar()

    ;['Dashboard', 'Productos', 'Categorías', 'Órdenes', 'Devoluciones', 'Usuarios', 'Reportes'].forEach((texto) => {
      expect(screen.getByText(texto)).not.toBeNull()
    })
  })

  it('el vendedor solo ve productos y órdenes', () => {
    iniciarComo('VENDEDOR', 'Vendedor')
    montar()

    expect(screen.getByText('Productos')).not.toBeNull()
    expect(screen.getByText('Órdenes')).not.toBeNull()
    ;['Dashboard', 'Categorías', 'Devoluciones', 'Usuarios', 'Reportes'].forEach((texto) => {
      expect(screen.queryByText(texto)).toBeNull()
    })
  })
})
