// Dados no formato que a API devolve. Os usuários e papéis seguem o seed (prisma/seed.ts).
export const API_URL = 'http://api.test'

export const demoUser = { id: 'user-demo', name: 'Conta Demo', email: 'demo@taskmanager.com' }
export const anaUser = { id: 'user-ana', name: 'Ana Silva', email: 'ana@taskmanager.com' }

export const workspaceSummary = {
  id: 'ws-1',
  name: 'Projeto Portfólio',
  ownerId: demoUser.id,
  _count: { members: 2, tasks: 3 },
}

// GET /workspaces/:workspaceId: membros com o role de cada um.
export const workspaceDetail = {
  ...workspaceSummary,
  members: [
    { id: 'member-demo', role: 'ADMIN', userId: demoUser.id, workspaceId: 'ws-1', user: demoUser },
    { id: 'member-ana', role: 'MEMBER', userId: anaUser.id, workspaceId: 'ws-1', user: anaUser },
  ],
  _count: { tasks: 3 },
}

export function makeTask(overrides: Partial<TaskFixture> & { id: string; title: string }): TaskFixture {
  return {
    description: null,
    status: 'TODO',
    workspaceId: 'ws-1',
    assigneeId: null,
    creatorId: demoUser.id,
    assignee: null,
    creator: demoUser,
    ...overrides,
  }
}

export interface TaskFixture {
  id: string
  title: string
  description: string | null
  status: string
  workspaceId: string
  assigneeId: string | null
  creatorId: string
  assignee: { id: string; name: string; email: string } | null
  creator: { id: string; name: string; email: string }
}

export const workspaceTasks: TaskFixture[] = [
  makeTask({ id: 'task-1', title: 'Desenhar login', status: 'TODO', assigneeId: anaUser.id, assignee: anaUser }),
  makeTask({ id: 'task-2', title: 'API de tarefas', status: 'IN_PROGRESS', assigneeId: demoUser.id, assignee: demoUser }),
  makeTask({ id: 'task-3', title: 'Autenticação JWT', status: 'DONE', assigneeId: demoUser.id, assignee: demoUser }),
]

// Guarda os tokens como o front faz depois do login.
export function signIn() {
  localStorage.setItem('accessToken', 'access-1')
  localStorage.setItem('refreshToken', 'refresh-1')
}
