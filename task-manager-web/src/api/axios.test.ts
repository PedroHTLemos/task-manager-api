import { describe, it, expect, beforeEach, vi } from 'vitest'
import { http, HttpResponse, delay } from 'msw'
import { server } from '../test/server'
import { API_URL } from '../test/fixtures'

// O módulo guarda a renovação em andamento (`refreshing`). Recarregar o módulo a cada teste isola esse estado.
async function loadApi() {
  vi.resetModules()
  const mod = await import('./axios')
  return mod.default
}

const TASKS = `${API_URL}/workspaces/:workspaceId/tasks`
const REFRESH = `${API_URL}/auth/refresh`
const UNAUTHORIZED = { error: 'Token inválido ou expirado.' }

describe('fila de refresh do interceptor (src/api/axios.ts)', () => {
  let location: { href: string }

  beforeEach(() => {
    localStorage.setItem('accessToken', 'access-1')
    localStorage.setItem('refreshToken', 'refresh-1')
    location = { href: 'http://localhost:5173/dashboard' }
    vi.stubGlobal('location', location)
  })

  it('duas requisições simultâneas com 401 geram um único refresh e as duas terminam com o token novo', async () => {
    const api = await loadApi()
    let refreshCalls = 0
    let unauthorizedCalls = 0
    const succeededFor: string[] = []

    // O refresh só responde depois que as duas requisições receberam 401, para as duas caírem na mesma renovação.
    let releaseRefresh!: () => void
    const bothUnauthorized = new Promise<void>((resolve) => (releaseRefresh = resolve))

    server.use(
      http.get(TASKS, ({ request, params }) => {
        if (request.headers.get('authorization') === 'Bearer access-2') {
          succeededFor.push(String(params.workspaceId))
          return HttpResponse.json([])
        }
        unauthorizedCalls++
        if (unauthorizedCalls === 2) releaseRefresh()
        return HttpResponse.json(UNAUTHORIZED, { status: 401 })
      }),
      http.post(REFRESH, async () => {
        await bothUnauthorized
        refreshCalls++
        return HttpResponse.json({ accessToken: 'access-2', refreshToken: 'refresh-2' })
      }),
    )

    const [a, b] = await Promise.all([
      api.get('/workspaces/ws-1/tasks'),
      api.get('/workspaces/ws-2/tasks'),
    ])

    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    expect(unauthorizedCalls).toBe(2)
    expect(refreshCalls).toBe(1)
    expect(succeededFor.sort()).toEqual(['ws-1', 'ws-2'])
    expect(localStorage.getItem('accessToken')).toBe('access-2')
    expect(localStorage.getItem('refreshToken')).toBe('refresh-2')
    expect(location.href).toBe('http://localhost:5173/dashboard')
  })

  it('requisição que saiu com um token já substituído é repetida com o token atual, sem novo refresh', async () => {
    const api = await loadApi()
    let refreshCalls = 0

    server.use(
      http.get(TASKS, ({ request }) => {
        if (request.headers.get('authorization') === 'Bearer access-2') {
          return HttpResponse.json([])
        }
        // Outra renovação terminou enquanto esta requisição estava no ar.
        localStorage.setItem('accessToken', 'access-2')
        return HttpResponse.json(UNAUTHORIZED, { status: 401 })
      }),
      http.post(REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ accessToken: 'access-3', refreshToken: 'refresh-3' })
      }),
    )

    const response = await api.get('/workspaces/ws-1/tasks')

    expect(response.status).toBe(200)
    expect(refreshCalls).toBe(0)
    expect(localStorage.getItem('accessToken')).toBe('access-2')
  })

  it('refresh que falha com 401 limpa o localStorage e redireciona para /login', async () => {
    const api = await loadApi()

    server.use(
      http.get(TASKS, () => HttpResponse.json(UNAUTHORIZED, { status: 401 })),
      http.post(REFRESH, () =>
        HttpResponse.json({ error: 'Refresh token inválido ou expirado.' }, { status: 401 }),
      ),
    )

    await expect(api.get('/workspaces/ws-1/tasks')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(localStorage.getItem('refreshToken')).toBeNull()
    expect(location.href).toBe('/login')
  })

  it('sem refresh token no localStorage não chama o refresh e redireciona para /login', async () => {
    const api = await loadApi()
    localStorage.removeItem('refreshToken')
    let refreshCalls = 0

    server.use(
      http.get(TASKS, () => HttpResponse.json(UNAUTHORIZED, { status: 401 })),
      http.post(REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ accessToken: 'x', refreshToken: 'y' })
      }),
    )

    await expect(api.get('/workspaces/ws-1/tasks')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(refreshCalls).toBe(0)
    expect(localStorage.getItem('accessToken')).toBeNull()
    expect(location.href).toBe('/login')
  })

  it('401 depois do retry não entra em loop: uma repetição, um refresh e o erro chega ao chamador', async () => {
    const api = await loadApi()
    let tasksCalls = 0
    let refreshCalls = 0

    server.use(
      http.get(TASKS, () => {
        tasksCalls++
        return HttpResponse.json(UNAUTHORIZED, { status: 401 })
      }),
      http.post(REFRESH, async () => {
        refreshCalls++
        await delay(5)
        return HttpResponse.json({ accessToken: 'access-2', refreshToken: 'refresh-2' })
      }),
    )

    await expect(api.get('/workspaces/ws-1/tasks')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(tasksCalls).toBe(2)
    expect(refreshCalls).toBe(1)
    expect(location.href).toBe('http://localhost:5173/dashboard')
  })

  it('401 em /auth/me com token expirado dispara o refresh e repete a requisição', async () => {
    const api = await loadApi()
    let refreshCalls = 0

    server.use(
      http.get(`${API_URL}/auth/me`, ({ request }) => {
        if (request.headers.get('authorization') === 'Bearer access-2') {
          return HttpResponse.json({ id: 'user-demo', name: 'Conta Demo', email: 'demo@taskmanager.com' })
        }
        return HttpResponse.json(UNAUTHORIZED, { status: 401 })
      }),
      http.post(REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ accessToken: 'access-2', refreshToken: 'refresh-2' })
      }),
    )

    const response = await api.get('/auth/me')

    expect(response.data).toMatchObject({ email: 'demo@taskmanager.com' })
    expect(refreshCalls).toBe(1)
    expect(localStorage.getItem('accessToken')).toBe('access-2')
    expect(location.href).toBe('http://localhost:5173/dashboard')
  })

  it('401 em /auth/login não chama o refresh, não redireciona e devolve o erro ao chamador', async () => {
    const api = await loadApi()
    localStorage.removeItem('accessToken')
    let refreshCalls = 0

    server.use(
      http.post(`${API_URL}/auth/login`, () =>
        HttpResponse.json({ error: 'Credenciais inválidas.' }, { status: 401 }),
      ),
      http.post(REFRESH, () => {
        refreshCalls++
        return HttpResponse.json({ accessToken: 'x', refreshToken: 'y' })
      }),
    )

    await expect(
      api.post('/auth/login', { email: 'demo@taskmanager.com', password: 'errada' }),
    ).rejects.toMatchObject({ response: { status: 401, data: { error: 'Credenciais inválidas.' } } })
    expect(refreshCalls).toBe(0)
    expect(location.href).toBe('http://localhost:5173/dashboard')
  })
})
