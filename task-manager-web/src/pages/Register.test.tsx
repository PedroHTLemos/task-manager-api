import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router-dom'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { Register } from './Register'

function renderRegister() {
  return renderWithProviders(
    <Routes>
      <Route path="/register" element={<Register />} />
      <Route path="/dashboard" element={<p>Painel de teste</p>} />
    </Routes>,
    { route: '/register' },
  )
}

const newUser = { id: 'user-new', name: 'Nova Pessoa', email: 'nova@taskmanager.com' }

describe('Register (src/pages/Register.tsx)', () => {
  it('cadastro com sucesso salva os tokens e navega para /dashboard', async () => {
    server.use(
      http.post(`${API_URL}/auth/register`, () =>
        HttpResponse.json({ user: newUser, accessToken: 'access-1', refreshToken: 'refresh-1' }, { status: 201 }),
      ),
    )
    renderRegister()

    await userEvent.type(screen.getByPlaceholderText('Seu nome'), 'Nova Pessoa')
    await userEvent.type(screen.getByPlaceholderText('seu@email.com'), 'nova@taskmanager.com')
    await userEvent.type(screen.getByPlaceholderText('mínimo 6 caracteres'), 'senha123')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Painel de teste')).toBeInTheDocument()
    expect(localStorage.getItem('accessToken')).toBe('access-1')
  })

  it('nome vazio é barrado pela validação do formulário e não envia a requisição', async () => {
    let registerCalls = 0
    server.use(
      http.post(`${API_URL}/auth/register`, () => {
        registerCalls++
        return HttpResponse.json({}, { status: 201 })
      }),
    )
    renderRegister()

    await userEvent.type(screen.getByPlaceholderText('seu@email.com'), 'nova@taskmanager.com')
    await userEvent.type(screen.getByPlaceholderText('mínimo 6 caracteres'), 'senha123')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(screen.getByPlaceholderText('Seu nome')).toBeInvalid()
    expect(registerCalls).toBe(0)
  })

  it('o campo de senha declara minlength 6 (o jsdom não aplica minlength, então o teste confere o atributo)', () => {
    renderRegister()

    expect(screen.getByPlaceholderText('mínimo 6 caracteres')).toHaveAttribute('minlength', '6')
  })

  it('erro da API (email já cadastrado) mostra a mensagem na tela sem redirecionar', async () => {
    const location = { href: 'http://localhost:5173/register' }
    vi.stubGlobal('location', location)
    server.use(
      http.post(`${API_URL}/auth/register`, () =>
        HttpResponse.json({ error: 'Email já cadastrado.' }, { status: 409 }),
      ),
    )
    renderRegister()

    await userEvent.type(screen.getByPlaceholderText('Seu nome'), 'Nova Pessoa')
    await userEvent.type(screen.getByPlaceholderText('seu@email.com'), 'ana@taskmanager.com')
    await userEvent.type(screen.getByPlaceholderText('mínimo 6 caracteres'), 'senha123')
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(await screen.findByText('Erro ao criar conta. Tente outro email.')).toBeInTheDocument()
    expect(screen.queryByText('Painel de teste')).not.toBeInTheDocument()
    expect(location.href).toBe('http://localhost:5173/register')
  })
})
