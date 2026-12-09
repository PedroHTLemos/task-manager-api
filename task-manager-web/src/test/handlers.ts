import { http, HttpResponse } from 'msw'
import { API_URL, demoUser, workspaceDetail, workspaceSummary, workspaceTasks } from './fixtures'

// Respostas de uma sessão já aberta no dashboard, com `loggedUser` como usuário autenticado.
export function dashboardHandlers(loggedUser: { id: string; name: string; email: string } = demoUser) {
  return [
    http.get(`${API_URL}/auth/me`, () => HttpResponse.json(loggedUser)),
    http.get(`${API_URL}/workspaces`, () => HttpResponse.json([workspaceSummary])),
    http.get(`${API_URL}/workspaces/:workspaceId`, () => HttpResponse.json(workspaceDetail)),
    http.get(`${API_URL}/workspaces/:workspaceId/tasks`, () => HttpResponse.json(workspaceTasks)),
  ]
}
