import { describe, it, expect, vi } from 'vitest'
import type { ReactNode } from 'react'
import { renderHook, waitFor, act } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server'
import { API_URL, workspaceTasks } from '../test/fixtures'
import { useTasks, useUpdateTask, useCreateTask } from './useTasks'

function wrapperWith(queryClient: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )
}

function newQueryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
}

describe('erros das mutações de tarefa (src/hooks/useTasks.ts)', () => {
  it('a edição com 403 envia a mensagem da API ao onError e recarrega o quadro', async () => {
    let tasksGets = 0
    server.use(
      http.get(`${API_URL}/workspaces/:workspaceId/tasks`, () => {
        tasksGets++
        return HttpResponse.json(workspaceTasks)
      }),
      http.patch(`${API_URL}/workspaces/:workspaceId/tasks/:taskId`, () =>
        HttpResponse.json({ error: 'Você só pode editar tarefas atribuídas a você.' }, { status: 403 }),
      ),
    )
    const onError = vi.fn()

    const { result } = renderHook(
      () => ({ tasks: useTasks('ws-1'), update: useUpdateTask('ws-1', onError) }),
      { wrapper: wrapperWith(newQueryClient()) },
    )
    await waitFor(() => expect(result.current.tasks.isSuccess).toBe(true))
    expect(tasksGets).toBe(1)

    act(() => result.current.update.mutate({ taskId: 'task-1', status: 'DONE' }))

    await waitFor(() => expect(onError).toHaveBeenCalledWith('Você só pode editar tarefas atribuídas a você.'))
    await waitFor(() => expect(tasksGets).toBe(2))
  })

  it('erro de rede na criação chega ao onError com a mensagem genérica', async () => {
    server.use(http.post(`${API_URL}/workspaces/:workspaceId/tasks`, () => HttpResponse.error()))
    const onError = vi.fn()

    const { result } = renderHook(() => useCreateTask('ws-1', onError), {
      wrapper: wrapperWith(newQueryClient()),
    })
    act(() => result.current.mutate({ title: 'Nova tarefa' }))

    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith('Não foi possível completar a ação. Tente novamente.'),
    )
  })
})
