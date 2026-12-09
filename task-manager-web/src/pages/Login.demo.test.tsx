import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL, anaUser, demoUser } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { DEMO_BANNER, DEMO_PASSWORD } from '../config/demo'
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

describe('modo demo na tela de login (VITE_DEMO_MODE=true)', () => {
  it('mostra os botões de ADMIN e MEMBER e o aviso de dados reiniciados', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    renderLogin()

    expect(screen.getByRole('button', { name: 'Entrar como ADMIN' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Entrar como MEMBER' })).toBeInTheDocument()
    expect(screen.getByText(DEMO_BANNER)).toBeInTheDocument()
  })

  it('o card antigo com a senha da demo não aparece mais', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    renderLogin()

    expect(screen.queryByText('Conta de demonstração')).not.toBeInTheDocument()
    expect(screen.queryByText(`Senha: ${DEMO_PASSWORD}`)).not.toBeInTheDocument()
  })

  it('fora do modo demo não mostra os botões nem o aviso', () => {
    renderLogin()

    expect(screen.queryByRole('button', { name: 'Entrar como ADMIN' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Entrar como MEMBER' })).not.toBeInTheDocument()
    expect(screen.queryByText(DEMO_BANNER)).not.toBeInTheDocument()
  })

  it('"Entrar como MEMBER" faz login real na API com a conta da Ana e salva os tokens', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    let corpoRecebido: unknown
    server.use(
      http.post(`${API_URL}/auth/login`, async ({ request }) => {
        corpoRecebido = await request.json()
        return HttpResponse.json({ user: anaUser, accessToken: 'access-ana', refreshToken: 'refresh-ana' })
      }),
    )
    renderLogin()

    await userEvent.click(screen.getByRole('button', { name: 'Entrar como MEMBER' }))

    expect(await screen.findByText('Painel de teste')).toBeInTheDocument()
    expect(corpoRecebido).toEqual({ email: anaUser.email, password: DEMO_PASSWORD })
    expect(localStorage.getItem('accessToken')).toBe('access-ana')
    expect(localStorage.getItem('refreshToken')).toBe('refresh-ana')
  })

  it('"Entrar como ADMIN" faz login real na API com a conta demo', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    let corpoRecebido: unknown
    server.use(
      http.post(`${API_URL}/auth/login`, async ({ request }) => {
        corpoRecebido = await request.json()
        return HttpResponse.json({ user: demoUser, accessToken: 'access-demo', refreshToken: 'refresh-demo' })
      }),
    )
    renderLogin()

    await userEvent.click(screen.getByRole('button', { name: 'Entrar como ADMIN' }))

    expect(await screen.findByText('Painel de teste')).toBeInTheDocument()
    expect(corpoRecebido).toEqual({ email: demoUser.email, password: DEMO_PASSWORD })
  })

  it('um botão da demo com credencial recusada mostra o erro e não entra', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    server.use(
      http.post(`${API_URL}/auth/login`, () =>
        HttpResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 }),
      ),
    )
    renderLogin()

    await userEvent.click(screen.getByRole('button', { name: 'Entrar como MEMBER' }))

    expect(await screen.findByText('Email ou senha incorretos.')).toBeInTheDocument()
    expect(screen.queryByText('Painel de teste')).not.toBeInTheDocument()
  })
})

describe('cadastro fechado (VITE_REGISTRATION_ENABLED=false)', () => {
  it('esconde o link Cadastre-se', () => {
    vi.stubEnv('VITE_REGISTRATION_ENABLED', 'false')
    renderLogin()

    expect(screen.queryByText('Cadastre-se')).not.toBeInTheDocument()
  })

  it('sem a variável, o link Cadastre-se aparece', () => {
    renderLogin()

    expect(screen.getByText('Cadastre-se')).toBeInTheDocument()
  })
})
