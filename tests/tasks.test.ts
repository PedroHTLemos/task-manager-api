import { addMember, api, createAuthenticatedUser, createTask, createUser, createWorkspace } from './helpers'
import prisma from '../src/prisma/client'

const tasksUrl = (workspaceId: string) => `/workspaces/${workspaceId}/tasks`

async function setup() {
  const admin = await createAuthenticatedUser({ name: 'Admin' })
  const memberA = await createAuthenticatedUser({ name: 'Membro A' })
  const memberB = await createAuthenticatedUser({ name: 'Membro B' })
  const ws = await createWorkspace(admin.user.id)
  await addMember(ws.id, memberA.user.id, 'MEMBER')
  await addMember(ws.id, memberB.user.id, 'MEMBER')
  return { admin, memberA, memberB, ws }
}

describe('POST /workspaces/:workspaceId/tasks', () => {
  it('cria tarefa com 201 e o criador registrado', async () => {
    const { memberA, ws } = await setup()

    const res = await api()
      .post(tasksUrl(ws.id))
      .set('Authorization', memberA.auth)
      .send({ title: 'Nova tarefa', description: 'Detalhe' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ title: 'Nova tarefa', status: 'TODO', creatorId: memberA.user.id, workspaceId: ws.id })
  })

  it('retorna 400 sem título', async () => {
    const { memberA, ws } = await setup()
    const res = await api().post(tasksUrl(ws.id)).set('Authorization', memberA.auth).send({ description: 'x' })
    expect(res.status).toBe(400)
  })

  it('retorna 400 quando title não é texto', async () => {
    const { memberA, ws } = await setup()

    const res = await api().post(tasksUrl(ws.id)).set('Authorization', memberA.auth).send({ title: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Título deve ser texto.')
    expect(await prisma.task.count({ where: { workspaceId: ws.id } })).toBe(0)
  })

  it('retorna 400 quando assigneeId é string vazia', async () => {
    const { admin, ws } = await setup()

    const res = await api()
      .post(tasksUrl(ws.id))
      .set('Authorization', admin.auth)
      .send({ title: 'Tarefa', assigneeId: '' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Responsável não é membro deste workspace.')
    expect(await prisma.task.count({ where: { workspaceId: ws.id } })).toBe(0)
  })

  it('retorna 400 quando o responsável não é membro do workspace', async () => {
    const { admin, ws } = await setup()
    const forasteiro = await createUser()

    const res = await api()
      .post(tasksUrl(ws.id))
      .set('Authorization', admin.auth)
      .send({ title: 'Tarefa', assigneeId: forasteiro.id })

    expect(res.status).toBe(400)
    expect(await prisma.task.count({ where: { workspaceId: ws.id } })).toBe(0)
  })
})

describe('GET /workspaces/:workspaceId/tasks', () => {
  it('filtra por status', async () => {
    const { admin, ws } = await setup()
    await createTask(ws.id, admin.user.id, { title: 'A', status: 'TODO' })
    await createTask(ws.id, admin.user.id, { title: 'B', status: 'DONE' })
    await createTask(ws.id, admin.user.id, { title: 'C', status: 'DONE' })

    const res = await api().get(`${tasksUrl(ws.id)}?status=DONE`).set('Authorization', admin.auth)

    expect(res.status).toBe(200)
    expect(res.body.map((t: { title: string }) => t.title).sort()).toEqual(['B', 'C'])
  })

  it('filtra por assigneeId', async () => {
    const { admin, memberA, memberB, ws } = await setup()
    await createTask(ws.id, admin.user.id, { title: 'da A', assigneeId: memberA.user.id })
    await createTask(ws.id, admin.user.id, { title: 'do B', assigneeId: memberB.user.id })
    await createTask(ws.id, admin.user.id, { title: 'sem dono' })

    const res = await api().get(`${tasksUrl(ws.id)}?assigneeId=${memberA.user.id}`).set('Authorization', admin.auth)

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].title).toBe('da A')
  })

  it('não lista tarefas de outro workspace', async () => {
    const { admin, ws } = await setup()
    const outro = await createAuthenticatedUser()
    const outroWs = await createWorkspace(outro.user.id)
    await createTask(outroWs.id, outro.user.id, { title: 'alheia' })
    await createTask(ws.id, admin.user.id, { title: 'minha' })

    const res = await api().get(tasksUrl(ws.id)).set('Authorization', admin.auth)

    expect(res.body.map((t: { title: string }) => t.title)).toEqual(['minha'])
  })
})

describe('GET /workspaces/:workspaceId/tasks/:taskId', () => {
  it('retorna 404 para tarefa de outro workspace', async () => {
    const { admin, ws } = await setup()
    const outro = await createAuthenticatedUser()
    const outroWs = await createWorkspace(outro.user.id)
    const alheia = await createTask(outroWs.id, outro.user.id)

    const res = await api().get(`${tasksUrl(ws.id)}/${alheia.id}`).set('Authorization', admin.auth)

    expect(res.status).toBe(404)
  })

  it('retorna a tarefa do próprio workspace', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)

    const res = await api().get(`${tasksUrl(ws.id)}/${task.id}`).set('Authorization', admin.auth)

    expect(res.status).toBe(200)
    expect(res.body.id).toBe(task.id)
  })
})

describe('PATCH /workspaces/:workspaceId/tasks/:taskId', () => {
  it('MEMBER edita tarefa atribuída a ele', async () => {
    const { memberA, admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id, { assigneeId: memberA.user.id })

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', memberA.auth)
      .send({ status: 'IN_PROGRESS' })

    expect(res.status).toBe(200)
    expect(res.body.status).toBe('IN_PROGRESS')
  })

  it('MEMBER recebe 403 em tarefa de outro', async () => {
    const { memberA, memberB, admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id, { assigneeId: memberB.user.id, title: 'do B' })

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', memberA.auth)
      .send({ title: 'invadida' })

    expect(res.status).toBe(403)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.title).toBe('do B')
  })

  it('MEMBER pode reatribuir a própria tarefa a outro membro (intencional)', async () => {
    const { memberA, memberB, admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id, { assigneeId: memberA.user.id })

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', memberA.auth)
      .send({ assigneeId: memberB.user.id })

    expect(res.status).toBe(200)
    expect(res.body.assigneeId).toBe(memberB.user.id)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.assigneeId).toBe(memberB.user.id)
  })

  it('ADMIN edita qualquer tarefa', async () => {
    const { memberA, admin, ws } = await setup()
    const task = await createTask(ws.id, memberA.user.id, { assigneeId: memberA.user.id })

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', admin.auth)
      .send({ title: 'Editada pelo admin' })

    expect(res.status).toBe(200)
    expect(res.body.title).toBe('Editada pelo admin')
  })
})

describe('DELETE /workspaces/:workspaceId/tasks/:taskId', () => {
  it('MEMBER recebe 403, mesmo na própria tarefa', async () => {
    const { memberA, admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id, { assigneeId: memberA.user.id })

    const res = await api().delete(`${tasksUrl(ws.id)}/${task.id}`).set('Authorization', memberA.auth)

    expect(res.status).toBe(403)
    expect(await prisma.task.findUnique({ where: { id: task.id } })).not.toBeNull()
  })

  it('ADMIN exclui a tarefa', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)

    const res = await api().delete(`${tasksUrl(ws.id)}/${task.id}`).set('Authorization', admin.auth)

    expect(res.status).toBe(204)
    expect(await prisma.task.findUnique({ where: { id: task.id } })).toBeNull()
  })
})

describe('não membro', () => {
  it('recebe 403 em todas as rotas de tarefas', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)
    const intruso = await createAuthenticatedUser()
    const base = `${tasksUrl(ws.id)}`

    const responses = await Promise.all([
      api().get(base).set('Authorization', intruso.auth),
      api().get(`${base}/${task.id}`).set('Authorization', intruso.auth),
      api().post(base).set('Authorization', intruso.auth).send({ title: 'x' }),
      api().patch(`${base}/${task.id}`).set('Authorization', intruso.auth).send({ title: 'x' }),
      api().delete(`${base}/${task.id}`).set('Authorization', intruso.auth),
    ])

    for (const res of responses) expect(res.status).toBe(403)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.title).toBe('Tarefa de teste')
  })
})

// ---- Regressões encontradas na revisão: escritas antes da correção ----
describe('regressões', () => {
  it('PATCH com assigneeId de quem não é membro retorna 400 e não altera a tarefa', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)
    const forasteiro = await createUser()

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', admin.auth)
      .send({ assigneeId: forasteiro.id })

    expect(res.status).toBe(400)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.assigneeId).toBeNull()
  })

  it('PATCH com status inválido retorna 400', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', admin.auth)
      .send({ status: 'ARQUIVADO' })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/status/i)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.status).toBe('TODO')
  })

  it('PATCH com status de tipo errado retorna 400 e não altera a tarefa', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', admin.auth)
      .send({ status: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/status/i)
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.status).toBe('TODO')
  })

  it('PATCH com assigneeId de tipo errado retorna 400 e não altera a tarefa', async () => {
    const { admin, ws } = await setup()
    const task = await createTask(ws.id, admin.user.id)

    const res = await api()
      .patch(`${tasksUrl(ws.id)}/${task.id}`)
      .set('Authorization', admin.auth)
      .send({ assigneeId: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Responsável deve ser texto ou null.')
    expect((await prisma.task.findUnique({ where: { id: task.id } }))?.assigneeId).toBeNull()
  })

  it('GET com ?status= inválido retorna 400', async () => {
    const { admin, ws } = await setup()

    const res = await api().get(`${tasksUrl(ws.id)}?status=ARQUIVADO`).set('Authorization', admin.auth)

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/status/i)
  })
})
