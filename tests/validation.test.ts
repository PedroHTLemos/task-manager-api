import { api, addMember, createAuthenticatedUser, createWorkspace, createUser, findMember, TEST_PASSWORD, SENHA_FALSA_DE_TESTE, SENHA_CURTA_DE_TESTE } from './helpers'
import { randomUUID } from 'node:crypto'
import prisma from '../src/prisma/client'

const novoEmail = () => `valida-${randomUUID()}@teste.com`

describe('POST /auth/register com zod', () => {
  it('senha com menos de 6 caracteres retorna 400 com mensagem própria', async () => {
    const res = await api()
      .post('/auth/register')
      .send({ name: 'Ana', email: novoEmail(), password: SENHA_CURTA_DE_TESTE })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Senha deve ter pelo menos 6 caracteres.')
  })

  it('name de tipo errado retorna 400 (antes respondia 500)', async () => {
    const res = await api()
      .post('/auth/register')
      .send({ name: 123, email: novoEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome deve ser texto.')
  })

  it('campo ausente retorna 400 com mensagem de ausência', async () => {
    const res = await api().post('/auth/register').send({ email: novoEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome é obrigatório.')
  })

  it('password ausente retorna 400 com mensagem de ausência', async () => {
    const res = await api().post('/auth/register').send({ name: 'Ana', email: novoEmail() })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Senha é obrigatória.')
  })
})

describe('POST /workspaces com zod', () => {
  it('name de tipo errado retorna 400 (antes respondia 500)', async () => {
    const { auth } = await createAuthenticatedUser()

    const res = await api().post('/workspaces').set('Authorization', auth).send({ name: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome do workspace deve ser texto.')
  })

  it('campo ausente retorna 400 com mensagem de ausência', async () => {
    const { auth } = await createAuthenticatedUser()

    const res = await api().post('/workspaces').set('Authorization', auth).send({})

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome do workspace é obrigatório.')
  })
})

describe('POST /workspaces/:workspaceId/members com zod', () => {
  it('email de tipo errado retorna 400 (antes respondia 500)', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)

    const res = await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Email deve ser texto.')
  })

  it('campo ausente retorna 400 com mensagem de ausência', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)

    const res = await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Email é obrigatório.')
  })

  it('a validação roda antes da busca no banco e não cria membro', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)
    const antes = await prisma.member.count({ where: { workspaceId: workspace.id } })

    await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: 123, role: 'ADMIN' })

    expect(await prisma.member.count({ where: { workspaceId: workspace.id } })).toBe(antes)
  })
})

describe('senha inválida em login usa constante de teste', () => {
  it('senha errada continua retornando 401', async () => {
    const user = await createUser()
    const res = await api().post('/auth/login').send({ email: user.email, password: SENHA_FALSA_DE_TESTE })

    expect(res.status).toBe(401)
  })
})

describe('POST /workspaces/:workspaceId/members com role', () => {
  it('role inválido retorna 400 com a lista de valores aceitos', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)
    const convidado = await createUser()

    const res = await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: convidado.email, role: 'OWNER' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Papel inválido. Use ADMIN ou MEMBER.')
    expect(await prisma.member.findUnique({
      where: { userId_workspaceId: { userId: convidado.id, workspaceId: workspace.id } },
    })).toBeNull()
  })

  it('role ausente cria o membro como MEMBER, como antes', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)
    const convidado = await createUser()

    const res = await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: convidado.email })

    expect(res.status).toBe(201)
    expect(res.body.role).toBe('MEMBER')
  })

  it('role ADMIN é aceito', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id)
    const convidado = await createUser()

    const res = await api()
      .post(`/workspaces/${workspace.id}/members`)
      .set('Authorization', owner.auth)
      .send({ email: convidado.email, role: 'ADMIN' })

    expect(res.status).toBe(201)
    expect(res.body.role).toBe('ADMIN')
  })
})

describe('PUT /workspaces/:workspaceId com zod', () => {
  it('nome ausente retorna 400 e o nome não muda', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id, 'Nome original')

    const res = await api()
      .put(`/workspaces/${workspace.id}`)
      .set('Authorization', owner.auth)
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome do workspace é obrigatório.')
    expect((await prisma.workspace.findUnique({ where: { id: workspace.id } }))?.name).toBe('Nome original')
  })

  it('nome de tipo errado retorna 400 e o nome não muda', async () => {
    const owner = await createAuthenticatedUser()
    const workspace = await createWorkspace(owner.user.id, 'Nome original')

    const res = await api()
      .put(`/workspaces/${workspace.id}`)
      .set('Authorization', owner.auth)
      .send({ name: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Nome do workspace deve ser texto.')
    expect((await prisma.workspace.findUnique({ where: { id: workspace.id } }))?.name).toBe('Nome original')
  })
})

describe('PATCH /workspaces/:workspaceId/members/:memberId/role com zod', () => {
  async function setup() {
    const admin = await createAuthenticatedUser()
    const workspace = await createWorkspace(admin.user.id)
    const convidado = await createUser()
    await addMember(workspace.id, convidado.id, 'MEMBER')
    const row = await findMember(workspace.id, convidado.id)
    return { admin, workspace, convidado, memberId: row!.id }
  }

  it('role ausente retorna 400 com a mensagem da lista e o role não muda', async () => {
    const { admin, workspace, convidado, memberId } = await setup()

    const res = await api()
      .patch(`/workspaces/${workspace.id}/members/${memberId}/role`)
      .set('Authorization', admin.auth)
      .send({})

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Role inválida. Use ADMIN ou MEMBER.')
    expect((await findMember(workspace.id, convidado.id))?.role).toBe('MEMBER')
  })

  it('role de tipo errado retorna 400 e o role não muda', async () => {
    const { admin, workspace, convidado, memberId } = await setup()

    const res = await api()
      .patch(`/workspaces/${workspace.id}/members/${memberId}/role`)
      .set('Authorization', admin.auth)
      .send({ role: 123 })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Role inválida. Use ADMIN ou MEMBER.')
    expect((await findMember(workspace.id, convidado.id))?.role).toBe('MEMBER')
  })

  it('role fora da lista retorna 400 e o role não muda', async () => {
    const { admin, workspace, convidado, memberId } = await setup()

    const res = await api()
      .patch(`/workspaces/${workspace.id}/members/${memberId}/role`)
      .set('Authorization', admin.auth)
      .send({ role: 'OWNER' })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Role inválida. Use ADMIN ou MEMBER.')
    expect((await findMember(workspace.id, convidado.id))?.role).toBe('MEMBER')
  })
})
