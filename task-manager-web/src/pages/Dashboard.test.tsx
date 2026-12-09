import { describe, it, expect } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL, anaUser, demoUser, signIn } from '../test/fixtures'
import { dashboardHandlers } from '../test/handlers'
import { renderWithProviders } from '../test/renderWithProviders'
import { Dashboard } from './Dashboard'

// Espera o quadro carregar e o detalhe do workspace (que traz os roles) estar no cache.
async function renderDashboard(loggedUser: typeof demoUser) {
  signIn()
  server.use(...dashboardHandlers(loggedUser))
  const { queryClient } = renderWithProviders(<Dashboard />, { route: '/dashboard' })
  await screen.findByText('Desenhar login')
  await waitFor(() => expect(queryClient.getQueryData(['workspace', 'ws-1'])).toBeDefined())
  return queryClient
}

describe('permissões no quadro (src/pages/Dashboard.tsx)', () => {
  it('ADMIN vê o botão × de exclusão em cada cartão', async () => {
    await renderDashboard(demoUser)

    const deleteButtons = await screen.findAllByRole('button', { name: '×' })
    expect(deleteButtons).toHaveLength(3)
  })

  it('MEMBER não vê nenhum botão × no quadro', async () => {
    await renderDashboard(anaUser)

    expect(screen.queryAllByRole('button', { name: '×' })).toHaveLength(0)
  })

  it('cada tarefa aparece na coluna do seu status', async () => {
    await renderDashboard(demoUser)

    const todo = screen.getByText('A fazer').closest('div')!.parentElement!
    const inProgress = screen.getByText('Em andamento').closest('div')!.parentElement!
    const done = screen.getByText('Concluído').closest('div')!.parentElement!

    expect(within(todo).getByText('Desenhar login')).toBeInTheDocument()
    expect(within(inProgress).getByText('API de tarefas')).toBeInTheDocument()
    expect(within(done).getByText('Autenticação JWT')).toBeInTheDocument()
  })
})

describe('erros visíveis na tela (faixa role="alert")', () => {
  it('mostra o texto de erro da API e a faixa pode ser fechada', async () => {
    await renderDashboard(demoUser)
    server.use(
      http.delete(`${API_URL}/workspaces/:workspaceId/tasks/:taskId`, () =>
        HttpResponse.json({ error: 'Permissão insuficiente.' }, { status: 403 }),
      ),
    )

    const [firstDelete] = await screen.findAllByRole('button', { name: '×' })
    await userEvent.click(firstDelete)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Permissão insuficiente.')

    await userEvent.click(within(alert).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
