import { api, TEST_PASSWORD, SENHA_MINIMA_DE_TESTE } from './helpers'
import { randomUUID } from 'node:crypto'

const novoEmail = () => `cadastro-${randomUUID()}@teste.com`

describe('REGISTRATION_ENABLED', () => {
  const original = process.env.REGISTRATION_ENABLED

  afterEach(() => {
    if (original === undefined) delete process.env.REGISTRATION_ENABLED
    else process.env.REGISTRATION_ENABLED = original
  })

  it('com REGISTRATION_ENABLED=false, POST /auth/register responde 403 com mensagem clara', async () => {
    process.env.REGISTRATION_ENABLED = 'false'
    const email = novoEmail()

    const res = await api().post('/auth/register').send({ name: 'Ana', email, password: TEST_PASSWORD })

    expect(res.status).toBe(403)
    expect(res.body.error).toBe('Cadastro desativado nesta instância.')
  })

  it('com REGISTRATION_ENABLED=false, nenhum usuário é criado', async () => {
    process.env.REGISTRATION_ENABLED = 'false'
    const email = novoEmail()

    await api().post('/auth/register').send({ name: 'Ana', email, password: TEST_PASSWORD })

    const res = await api().post('/auth/login').send({ email, password: TEST_PASSWORD })
    expect(res.status).toBe(401)
  })

  it('sem a variável, o cadastro fica ligado', async () => {
    delete process.env.REGISTRATION_ENABLED

    const res = await api().post('/auth/register').send({ name: 'Ana', email: novoEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(201)
  })

  it('com REGISTRATION_ENABLED=true, o cadastro funciona', async () => {
    process.env.REGISTRATION_ENABLED = 'true'

    const res = await api().post('/auth/register').send({ name: 'Ana', email: novoEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(201)
  })

  it('senha com exatamente 6 caracteres é aceita no cadastro', async () => {
    delete process.env.REGISTRATION_ENABLED

    const res = await api().post('/auth/register').send({ name: 'Ana', email: novoEmail(), password: SENHA_MINIMA_DE_TESTE })

    expect(res.status).toBe(201)
  })
})
