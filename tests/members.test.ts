import { addMember, api, createAuthenticatedUser, createTask, createWorkspace, createUser, findMember } from './helpers'
import prisma from '../src/prisma/client'

const membersUrl = (workspaceId: string) => `/workspaces/${workspaceId}/members`

async function setup() {
  const owner = await createAuthenticatedUser({ name: 'Dono' })
  const admin = await createAuthenticatedUser({ name: 'Admin' })
  const member = await createAuthenticatedUser({ name: 'Membro' })
  const ws = await createWorkspace(owner.user.id)
  await addMember(ws.id, admin.user.id, 'ADMIN')
  await addMember(ws.id, member.user.id, 'MEMBER')
  return { owner, admin, member, ws }
}

describe('GET /workspaces/:workspaceId/members', () => {
  it('lista os membros para qualquer membro do workspace', async () => {
    const { member, ws } = await setup()
    const res = await api().get(membersUrl(ws.id)).set('Authorization', member.auth)

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(3)
  })

  it('retorna 403 para não membro', async () => {
    const { ws } = await setup()
    const outsider = await createAuthenticatedUser()
    const res = await api().get(membersUrl(ws.id)).set('Authorization', outsider.auth)
    expect(res.status).toBe(403)
  })
})

describe('POST /workspaces/:workspaceId/members (convidar)', () => {
  it('ADMIN convida usuário existente', async () => {
    const { owner, ws } = await setup()
    const novo = await createUser({ name: 'Novo' })

    const res = await api()
      .post(membersUrl(ws.id))
      .set('Authorization', owner.auth)
      .send({ email: novo.email, role: 'MEMBER' })

    expect(res.status).toBe(201)
    expect(res.body.role).toBe('MEMBER')
    expect(res.body.user.email).toBe(novo.email)
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  it('MEMBER recebe 403 ao convidar', async () => {
    const { member, ws } = await setup()
    const novo = await createUser()

    const res = await api()
      .post(membersUrl(ws.id))
      .set('Authorization', member.auth)
      .send({ email: novo.email })

    expect(res.status).toBe(403)
    expect(await findMember(ws.id, novo.id)).toBeNull()
  })

  it('retorna 404 para e-mail inexistente', async () => {
    const { owner, ws } = await setup()
    const res = await api()
      .post(membersUrl(ws.id))
      .set('Authorization', owner.auth)
      .send({ email: 'ninguem@teste.com' })

    expect(res.status).toBe(404)
  })

  it('retorna 409 quando o usuário já é membro', async () => {
    const { owner, member, ws } = await setup()
    const res = await api()
      .post(membersUrl(ws.id))
      .set('Authorization', owner.auth)
      .send({ email: member.user.email })

    expect(res.status).toBe(409)
  })
})

describe('PATCH /workspaces/:workspaceId/members/:memberId/role', () => {
  it('ADMIN altera o role de um membro', async () => {
    const { owner, member, ws } = await setup()
    const row = await findMember(ws.id, member.user.id)

    const res = await api()
      .patch(`${membersUrl(ws.id)}/${row!.id}/role`)
      .set('Authorization', owner.auth)
      .send({ role: 'ADMIN' })

    expect(res.status).toBe(200)
    expect(res.body.role).toBe('ADMIN')
  })

  it('MEMBER recebe 403 e o role não muda', async () => {
    const { member, admin, ws } = await setup()
    const row = await findMember(ws.id, admin.user.id)

    const res = await api()
      .patch(`${membersUrl(ws.id)}/${row!.id}/role`)
      .set('Authorization', member.auth)
      .send({ role: 'MEMBER' })

    expect(res.status).toBe(403)
    expect((await findMember(ws.id, admin.user.id))?.role).toBe('ADMIN')
  })

  it('não permite alterar o role do dono (403)', async () => {
    const { owner, ws } = await setup()
    const ownerRow = await findMember(ws.id, owner.user.id)

    const res = await api()
      .patch(`${membersUrl(ws.id)}/${ownerRow!.id}/role`)
      .set('Authorization', owner.auth)
      .send({ role: 'MEMBER' })

    expect(res.status).toBe(403)
    expect((await findMember(ws.id, owner.user.id))?.role).toBe('ADMIN')
  })

  it('retorna 404 para memberId de outro workspace', async () => {
    const { owner, ws } = await setup()
    const outroDono = await createAuthenticatedUser()
    const outroWs = await createWorkspace(outroDono.user.id)
    const outroRow = await findMember(outroWs.id, outroDono.user.id)

    const res = await api()
      .patch(`${membersUrl(ws.id)}/${outroRow!.id}/role`)
      .set('Authorization', owner.auth)
      .send({ role: 'MEMBER' })

    expect(res.status).toBe(404)
  })
})

describe('DELETE /workspaces/:workspaceId/members/:memberId', () => {
  it('ADMIN remove um membro', async () => {
    const { owner, member, ws } = await setup()
    const row = await findMember(ws.id, member.user.id)

    const res = await api()
      .delete(`${membersUrl(ws.id)}/${row!.id}`)
      .set('Authorization', owner.auth)

    expect(res.status).toBe(204)
    expect(await findMember(ws.id, member.user.id)).toBeNull()
  })

  it('MEMBER recebe 403 e o membro continua no workspace', async () => {
    const { member, admin, ws } = await setup()
    const row = await findMember(ws.id, admin.user.id)

    const res = await api()
      .delete(`${membersUrl(ws.id)}/${row!.id}`)
      .set('Authorization', member.auth)

    expect(res.status).toBe(403)
    expect(await findMember(ws.id, admin.user.id)).not.toBeNull()
  })

  it('não permite remover o dono (403)', async () => {
    const { admin, owner, ws } = await setup()
    const ownerRow = await findMember(ws.id, owner.user.id)

    const res = await api()
      .delete(`${membersUrl(ws.id)}/${ownerRow!.id}`)
      .set('Authorization', admin.auth)

    expect(res.status).toBe(403)
    expect(await findMember(ws.id, owner.user.id)).not.toBeNull()
  })

  it('retorna 404 para memberId de outro workspace', async () => {
    const { owner, ws } = await setup()
    const outroDono = await createAuthenticatedUser()
    const outroWs = await createWorkspace(outroDono.user.id)
    const outroRow = await findMember(outroWs.id, outroDono.user.id)

    const res = await api()
      .delete(`${membersUrl(ws.id)}/${outroRow!.id}`)
      .set('Authorization', owner.auth)

    expect(res.status).toBe(404)
    expect(await findMember(outroWs.id, outroDono.user.id)).not.toBeNull()
  })
})

describe('remoção de membro desatribui as tarefas dele no workspace', () => {
  it('a tarefa continua existindo com assigneeId null; outros workspaces não são afetados', async () => {
    const { owner, member, ws } = await setup()
    const outroWs = await createWorkspace(owner.user.id, 'Outro workspace')
    await addMember(outroWs.id, member.user.id, 'MEMBER')

    const tarefaNoWs = await createTask(ws.id, owner.user.id, { title: 'do membro', assigneeId: member.user.id })
    const tarefaOutroWs = await createTask(outroWs.id, owner.user.id, { title: 'do membro em outro', assigneeId: member.user.id })
    const tarefaDeOutro = await createTask(ws.id, owner.user.id, { title: 'de outro', assigneeId: owner.user.id })

    const row = await findMember(ws.id, member.user.id)
    const res = await api()
      .delete(`${membersUrl(ws.id)}/${row!.id}`)
      .set('Authorization', owner.auth)

    expect(res.status).toBe(204)
    expect(await findMember(ws.id, member.user.id)).toBeNull()

    const depois = await prisma.task.findUnique({ where: { id: tarefaNoWs.id } })
    expect(depois).not.toBeNull()
    expect(depois?.assigneeId).toBeNull()

    expect((await prisma.task.findUnique({ where: { id: tarefaOutroWs.id } }))?.assigneeId).toBe(member.user.id)
    expect((await prisma.task.findUnique({ where: { id: tarefaDeOutro.id } }))?.assigneeId).toBe(owner.user.id)
  })
})

