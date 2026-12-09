import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

afterEach(() => {
  window.history.pushState({}, '', '/')
})

describe('rota /register com cadastro fechado (src/App.tsx)', () => {
  it('com VITE_REGISTRATION_ENABLED=false, /register redireciona para /login', async () => {
    vi.stubEnv('VITE_REGISTRATION_ENABLED', 'false')
    window.history.pushState({}, '', '/register')

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Criar conta' })).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  it('sem a variável, /register mostra a tela de cadastro', async () => {
    window.history.pushState({}, '', '/register')

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Criar conta' })).toBeInTheDocument()
  })
})
