import { addMember, api, createAuthenticatedUser, createTask, createWorkspace } from './helpers'
import prisma from '../src/prisma/client'

describe('POST /workspaces', () => {
  it('cria o workspace e o criador vira ADMIN', async () => {
    const { user, auth } = await createAuthenticatedUser()

    const res = await api().post('/workspaces').set('Authorization', auth).send({ name: 'Meu Projeto' })

    expect(res.status).toBe(201)
    expect(res.body.name).toBe('Meu Projeto')
    expect(res.body.ownerId).toBe(user.id)
    expect(res.body.members).toHaveLength(1)
    expect(res.body.members[0]).toMatchObject({ userId: user.id, role: 'ADMIN' })
  })

  it('retorna 400 sem nome', async () => {
    const { auth } = await createAuthenticatedUser()
    const res = await api().post('/workspaces').set('Authorization', auth).send({})
    expect(res.status).toBe(400)
  })

  it('retorna 401 sem token', async () => {
    const res = await api().post('/workspaces').send({ name: 'Sem auth' })
    expect(res.status).toBe(401)
  })
})

describe('GET /workspaces', () => {
  it('lista apenas os workspaces de que o usuário é membro', async () => {
    const ana = await createAuthenticatedUser({ name: 'Ana' })
    const bruno = await createAuthenticatedUser({ name: 'Bruno' })

    const anaWs = await createWorkspace(ana.user.id, 'Da Ana')
    const brunoWs = await createWorkspace(bruno.user.id, 'Do Bruno')
    const sharedWs = await createWorkspace(bruno.user.id, 'Compartilhado')
    await addMember(sharedWs.id, ana.user.id, 'MEMBER')

    const res = await api().get('/workspaces').set('Authorization', ana.auth)

    expect(res.status).toBe(200)
    const ids = res.body.map((w: { id: string }) => w.id).sort()
    expect(ids).toEqual([anaWs.id, sharedWs.id].sort())
    expect(ids).not.toContain(brunoWs.id)
  })

  it('retorna 401 sem token', async () => {
    const res = await api().get('/workspaces')
    expect(res.status).toBe(401)
  })

  it('retorna lista vazia para quem não é membro de nenhum', async () => {
    const { auth } = await createAuthenticatedUser()
    const res = await api().get('/workspaces').set('Authorization', auth)
    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })
})

describe('GET /workspaces/:workspaceId', () => {
  it('retorna 200 para membro', async () => {
    const owner = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)

    const res = await api().get(`/workspaces/${ws.id}`).set('Authorization', owner.auth)

    expect(res.status).toBe(200)
    expect(res.body.id).toBe(ws.id)
  })

  it('retorna 403 para quem não é membro', async () => {
    const owner = await createAuthenticatedUser()
    const intruso = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)

    const res = await api().get(`/workspaces/${ws.id}`).set('Authorization', intruso.auth)

    expect(res.status).toBe(403)
  })
})

describe('PUT /workspaces/:workspaceId', () => {
  it('retorna 403 para MEMBER', async () => {
    const owner = await createAuthenticatedUser()
    const member = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)
    await addMember(ws.id, member.user.id, 'MEMBER')

    const res = await api().put(`/workspaces/${ws.id}`).set('Authorization', member.auth).send({ name: 'Novo' })

    expect(res.status).toBe(403)
    const unchanged = await prisma.workspace.findUnique({ where: { id: ws.id } })
    expect(unchanged?.name).toBe('Workspace de Teste')
  })

  it('funciona para ADMIN', async () => {
    const owner = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)

    const res = await api().put(`/workspaces/${ws.id}`).set('Authorization', owner.auth).send({ name: 'Renomeado' })

    expect(res.status).toBe(200)
    expect(res.body.name).toBe('Renomeado')
  })
})

describe('DELETE /workspaces/:workspaceId', () => {
  it('retorna 403 para MEMBER e não remove nada', async () => {
    const owner = await createAuthenticatedUser()
    const member = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)
    await addMember(ws.id, member.user.id, 'MEMBER')

    const res = await api().delete(`/workspaces/${ws.id}`).set('Authorization', member.auth)

    expect(res.status).toBe(403)
    expect(await prisma.workspace.findUnique({ where: { id: ws.id } })).not.toBeNull()
  })

  it('funciona para ADMIN e remove em cascata tarefas e membros', async () => {
    const owner = await createAuthenticatedUser()
    const member = await createAuthenticatedUser()
    const ws = await createWorkspace(owner.user.id)
    await addMember(ws.id, member.user.id, 'MEMBER')
    await createTask(ws.id, owner.user.id, { title: 'T1' })
    await createTask(ws.id, owner.user.id, { title: 'T2' })

    expect(await prisma.task.count({ where: { workspaceId: ws.id } })).toBe(2)
    expect(await prisma.member.count({ where: { workspaceId: ws.id } })).toBe(2)

    const res = await api().delete(`/workspaces/${ws.id}`).set('Authorization', owner.auth)

    expect(res.status).toBe(204)
    expect(await prisma.workspace.findUnique({ where: { id: ws.id } })).toBeNull()
    expect(await prisma.task.count({ where: { workspaceId: ws.id } })).toBe(0)
    expect(await prisma.member.count({ where: { workspaceId: ws.id } })).toBe(0)
  })
})
