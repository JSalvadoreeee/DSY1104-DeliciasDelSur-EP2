// Pruebas de la pantalla de usuarios del administrador: listado, bloqueo de auto-eliminación y borrado
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminUsuarios from '../paginas/admin/AdminUsuarios'
import { SesionProvider } from '../contexto/SesionContexto'
import { usuariosServicio } from '../servicios/usuariosServicio'
import { CLAVE_SESION, CLAVE_TOKEN } from '../servicios/api'

const ADMIN = { id: 1, nombre: 'Admin Principal', correo: 'admin@deliciasdelsur.cl', rol: 'ADMINISTRADOR', estado: true }
const VENDEDOR = { id: 2, nombre: 'Carla Vendedora', correo: 'carla@deliciasdelsur.cl', rol: 'VENDEDOR', estado: false }

function montar(lista = [ADMIN, VENDEDOR]) {
  localStorage.setItem(CLAVE_TOKEN, 'token-admin')
  localStorage.setItem(CLAVE_SESION, JSON.stringify(ADMIN))
  spyOn(usuariosServicio, 'listar').and.resolveTo(lista)
  return render(
    <MemoryRouter>
      <SesionProvider>
        <AdminUsuarios />
      </SesionProvider>
    </MemoryRouter>
  )
}

describe('Usuarios del administrador', () => {
  afterEach(() => {
    cleanup()
    localStorage.removeItem(CLAVE_TOKEN)
    localStorage.removeItem(CLAVE_SESION)
  })

  it('lista los usuarios con su rol y estado, y bloquea eliminar al usuario actual', async () => {
    montar()

    expect(await screen.findByText('Admin Principal')).not.toBeNull()
    expect(screen.getByText('Carla Vendedora')).not.toBeNull()
    expect(screen.getByText('Activo')).not.toBeNull()
    expect(screen.getByText('Inactivo')).not.toBeNull()

    const botonesEliminar = screen.getAllByText('Eliminar')
    expect(botonesEliminar[0].disabled).toBe(true)
    expect(botonesEliminar[1].disabled).toBe(false)
  })

  it('elimina un usuario después de confirmar', async () => {
    spyOn(window, 'confirm').and.returnValue(true)
    const eliminar = spyOn(usuariosServicio, 'eliminar').and.resolveTo({})
    montar()

    await screen.findByText('Carla Vendedora')
    const botonesEliminar = screen.getAllByText('Eliminar')
    fireEvent.click(botonesEliminar[1])

    await waitFor(() => {
      expect(eliminar).toHaveBeenCalledWith(2)
    })
    expect(screen.queryByText('Carla Vendedora')).toBeNull()
  })

  it('muestra un mensaje de error cuando falla la carga de usuarios', async () => {
    spyOn(usuariosServicio, 'listar').and.rejectWith({
      response: { data: { mensaje: 'Acceso denegado a usuarios' } },
    })
    render(
      <MemoryRouter>
        <SesionProvider>
          <AdminUsuarios />
        </SesionProvider>
      </MemoryRouter>
    )

    expect(await screen.findByText('Acceso denegado a usuarios')).not.toBeNull()
  })
})