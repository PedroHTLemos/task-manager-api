import { describe, it, expect } from 'vitest'
import { screen } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL, demoUser, signIn } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { PrivateRoute } from './PrivateRoute'

function renderPrivate() {
  return renderWithProviders(
    <Routes>
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <p>Conteúdo privado</p>
          </PrivateRoute>
        }
      />
      <Route path="/login" element={<p>Tela de login</p>} />
    </Routes>,
    { route: '/dashboard' },
  )
}

describe('PrivateRoute (src/routes/PrivateRoute.tsx)', () => {
  it('sem sessão redireciona para /login', async () => {
    renderPrivate()

    expect(await screen.findByText('Tela de login')).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo privado')).not.toBeInTheDocument()
  })

  it('com sessão válida renderiza o conteúdo', async () => {
    signIn()
    server.use(http.get(`${API_URL}/auth/me`, () => HttpResponse.json(demoUser)))

    renderPrivate()

    expect(await screen.findByText('Conteúdo privado')).toBeInTheDocument()
    expect(screen.queryByText('Tela de login')).not.toBeInTheDocument()
  })
})
