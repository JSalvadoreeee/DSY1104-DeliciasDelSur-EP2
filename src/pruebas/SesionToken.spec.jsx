// Pruebas del token de renovación dentro de la sesión global
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { SesionProvider, useSesion } from '../contexto/SesionContexto'
import { autenticacionServicio } from '../servicios/autenticacionServicio'
import { CLAVE_REFRESH, CLAVE_SESION, CLAVE_TOKEN } from '../servicios/api'

function Panel() {
  const { usuario, iniciarSesion, cerrarSesion } = useSesion()
  return (
    <div>
      <span data-testid="nombre">{usuario ? usuario.nombre : 'sin sesión'}</span>
      <button onClick={() => iniciarSesion('ana@correo.cl', 'clave1234').catch(() => {})}>entrar</button>
      <button onClick={cerrarSesion}>salir</button>
    </div>
  )
}

function limpiarAlmacenamiento() {
  localStorage.removeItem(CLAVE_TOKEN)
  localStorage.removeItem(CLAVE_REFRESH)
  localStorage.removeItem(CLAVE_SESION)
}

const RESPUESTA = {
  token: 'jwt-acceso',
  refreshToken: 'jwt-renovacion',
  id: 2,
  nombre: 'Ana Perez',
  correo: 'ana@correo.cl',
  rol: 'CLIENTE',
}

describe('Sesión y token de renovación', () => {
  beforeEach(limpiarAlmacenamiento)
  afterEach(() => {
    cleanup()
    limpiarAlmacenamiento()
  })

  it('guarda el token de acceso y el de renovación al iniciar sesión', async () => {
    spyOn(autenticacionServicio, 'login').and.resolveTo(RESPUESTA)

    render(<SesionProvider><Panel /></SesionProvider>)
    fireEvent.click(screen.getByText('entrar'))

    await screen.findByText('Ana Perez')
    expect(localStorage.getItem(CLAVE_TOKEN)).toBe('jwt-acceso')
    expect(localStorage.getItem(CLAVE_REFRESH)).toBe('jwt-renovacion')
  })

  it('no guarda el token de renovación dentro de los datos de la sesión', async () => {
    spyOn(autenticacionServicio, 'login').and.resolveTo(RESPUESTA)

    render(<SesionProvider><Panel /></SesionProvider>)
    fireEvent.click(screen.getByText('entrar'))

    await screen.findByText('Ana Perez')
    expect(localStorage.getItem(CLAVE_SESION)).not.toContain('jwt-renovacion')
  })

  it('al cerrar sesión borra también el token de renovación', async () => {
    spyOn(autenticacionServicio, 'login').and.resolveTo(RESPUESTA)

    render(<SesionProvider><Panel /></SesionProvider>)
    fireEvent.click(screen.getByText('entrar'))
    await screen.findByText('Ana Perez')

    fireEvent.click(screen.getByText('salir'))

    expect(localStorage.getItem(CLAVE_TOKEN)).toBeNull()
    expect(localStorage.getItem(CLAVE_REFRESH)).toBeNull()
  })

  it('un login sin token de renovación borra el que hubiera de una sesión anterior', async () => {
    localStorage.setItem(CLAVE_REFRESH, 'renovacion-antigua')
    spyOn(autenticacionServicio, 'login').and.resolveTo({ ...RESPUESTA, refreshToken: undefined })

    render(<SesionProvider><Panel /></SesionProvider>)
    fireEvent.click(screen.getByText('entrar'))

    await screen.findByText('Ana Perez')
    expect(localStorage.getItem(CLAVE_REFRESH)).toBeNull()
  })
})
