import { describe, it, expect, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL, demoUser } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { Login } from './Login'

function renderLogin() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<p>Painel de teste</p>} />
    </Routes>,
    { route: '/login' },
  )
}

async function fillAndSubmit(email: string, password: string) {
  await userEvent.type(screen.getByPlaceholderText('seu@email.com'), email)
  await userEvent.type(screen.getByPlaceholderText('••••••••'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('Login (src/pages/Login.tsx)', () => {
  it('login com sucesso salva os tokens e navega para /dashboard', async () => {
    server.use(
      http.post(`${API_URL}/auth/login`, () =>
        HttpResponse.json({ user: demoUser, accessToken: 'access-1', refreshToken: 'refresh-1' }),
      ),
    )
    renderLogin()

    await fillAndSubmit('demo@taskmanager.com', 'demo1234')

    expect(await screen.findByText('Painel de teste')).toBeInTheDocument()
    expect(localStorage.getItem('accessToken')).toBe('access-1')
    expect(localStorage.getItem('refreshToken')).toBe('refresh-1')
  })

  it('credencial inválida não salva tokens e não navega para o dashboard', async () => {
    const location = { href: 'http://localhost:5173/login' }
    vi.stubGlobal('location', location)
    server.use(
      http.post(`${API_URL}/auth/login`, () =>
        HttpResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 }),
      ),
    )
    renderLogin()

    await fillAndSubmit('demo@taskmanager.com', 'senha-errada')

    await waitFor(() => expect(localStorage.getItem('refreshToken')).toBeNull())
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(screen.queryByText('Painel de teste')).not.toBeInTheDocument()
  })

  // BUG CONHECIDO, documentado aqui e não corrigido nesta fase.
  // Um 401 de /auth/login passa pelo interceptor de src/api/axios.ts: sem refresh token, ele limpa
  // o localStorage e faz window.location.href = '/login'. No navegador isso recarrega a página e a
  // mensagem de erro some. Este teste falha de propósito enquanto o bug existir: quando o interceptor
  // ignorar /auth/login, ele passa a falhar e deve ser trocado por um teste normal.
  it.fails('credencial inválida mostra o erro sem redirecionar a página (bug conhecido do interceptor)', async () => {
    const location = { href: 'http://localhost:5173/login' }
    vi.stubGlobal('location', location)
    server.use(
      http.post(`${API_URL}/auth/login`, () =>
        HttpResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 }),
      ),
    )
    renderLogin()

    await fillAndSubmit('demo@taskmanager.com', 'senha-errada')

    expect(await screen.findByText('Email ou senha incorretos.')).toBeInTheDocument()
    expect(location.href).toBe('http://localhost:5173/login')
  })
})
