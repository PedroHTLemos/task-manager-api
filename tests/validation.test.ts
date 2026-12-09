import { api, createAuthenticatedUser, createWorkspace, createUser, TEST_PASSWORD, SENHA_FALSA_DE_TESTE } from './helpers'
import { randomUUID } from 'node:crypto'
import prisma from '../src/prisma/client'

const novoEmail = () => `valida-${randomUUID()}@teste.com`

describe('POST /auth/register com zod', () => {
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
