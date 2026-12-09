import { randomUUID } from 'node:crypto'
import request from 'supertest'
import bcrypt from 'bcryptjs'
import app from '../../src/app'
import prisma from '../../src/prisma/client'

export const TEST_PASSWORD = 'senha1234'
// Senha usada só em casos de falha. Constante com nome explícito, para não parecer segredo em código.
export const SENHA_FALSA_DE_TESTE = 'x'
// Senhas de cadastro abaixo e no limite do mínimo de 6 caracteres.
export const SENHA_CURTA_DE_TESTE = 'abcde'
export const SENHA_MINIMA_DE_TESTE = 'abcdef'

export const api = () => request(app)

export function bearer(token: string) {
  return `Bearer ${token}`
}

// Cria usuário direto no banco (sem passar pela API de registro).
export async function createUser(overrides: { name?: string; email?: string; password?: string } = {}) {
  const password = overrides.password ?? TEST_PASSWORD
  const user = await prisma.user.create({
    data: {
      name: overrides.name ?? 'Usuário de Teste',
      email: overrides.email ?? `user-${randomUUID()}@teste.com`,
      passwordHash: await bcrypt.hash(password, 4),
    },
  })
  return { ...user, password }
}

// Faz login pela API real e devolve os tokens.
export async function login(email: string, password: string = TEST_PASSWORD) {
  const res = await api().post('/auth/login').send({ email, password })
  if (res.status !== 200) {
    throw new Error(`Falha no login de helper: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body as { user: { id: string; name: string; email: string }; accessToken: string; refreshToken: string }
}

// Usuário já criado e logado: o atalho usado pela maioria dos testes.
export async function createAuthenticatedUser(overrides: { name?: string; email?: string } = {}) {
  const user = await createUser(overrides)
  const session = await login(user.email, user.password)
  return { user, accessToken: session.accessToken, refreshToken: session.refreshToken, auth: bearer(session.accessToken) }
}

// Cria workspace com o dono já como ADMIN, como faz a rota POST /workspaces.
export async function createWorkspace(ownerId: string, name = 'Workspace de Teste') {
  return prisma.workspace.create({
    data: {
      name,
      ownerId,
      members: { create: { userId: ownerId, role: 'ADMIN' } },
    },
  })
}

export async function addMember(workspaceId: string, userId: string, role: 'ADMIN' | 'MEMBER' = 'MEMBER') {
  return prisma.member.create({ data: { workspaceId, userId, role } })
}

export async function findMember(workspaceId: string, userId: string) {
  return prisma.member.findUnique({
    where: { userId_workspaceId: { userId, workspaceId } },
  })
}

export async function createTask(
  workspaceId: string,
  creatorId: string,
  data: { title?: string; status?: 'TODO' | 'IN_PROGRESS' | 'DONE'; assigneeId?: string | null } = {}
) {
  return prisma.task.create({
    data: {
      title: data.title ?? 'Tarefa de teste',
      status: data.status ?? 'TODO',
      workspaceId,
      creatorId,
      assigneeId: data.assigneeId ?? null,
    },
  })
}
