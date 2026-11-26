import { api, bearer, createUser, login, TEST_PASSWORD } from './helpers'
import { randomUUID } from 'node:crypto'

const newEmail = () => `novo-${randomUUID()}@teste.com`

describe('POST /auth/register', () => {
  it('cria o usuário e devolve 201 com tokens', async () => {
    const email = newEmail()
    const res = await api().post('/auth/register').send({ name: 'Ana', email, password: TEST_PASSWORD })

    expect(res.status).toBe(201)
    expect(res.body.user).toMatchObject({ name: 'Ana', email })
    expect(typeof res.body.accessToken).toBe('string')
    expect(typeof res.body.refreshToken).toBe('string')
  })

  it('não devolve passwordHash na resposta', async () => {
    const res = await api()
      .post('/auth/register')
      .send({ name: 'Ana', email: newEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(201)
    expect(JSON.stringify(res.body)).not.toContain('passwordHash')
    expect(res.body.user).not.toHaveProperty('passwordHash')
  })

  it.each([
    ['sem name', { email: newEmail(), password: TEST_PASSWORD }],
    ['sem email', { name: 'Ana', password: TEST_PASSWORD }],
    ['sem password', { name: 'Ana', email: newEmail() }],
  ])('retorna 400 quando faltam campos (%s)', async (_, body) => {
    const res = await api().post('/auth/register').send(body)
    expect(res.status).toBe(400)
    expect(res.body.error).toBeDefined()
  })

  it('retorna 409 quando o e-mail já existe', async () => {
    const user = await createUser()
    const res = await api()
      .post('/auth/register')
      .send({ name: 'Outra', email: user.email, password: TEST_PASSWORD })

    expect(res.status).toBe(409)
  })
})

describe('POST /auth/login', () => {
  it('retorna 200 com tokens com credenciais corretas', async () => {
    const user = await createUser()
    const res = await api().post('/auth/login').send({ email: user.email, password: TEST_PASSWORD })

    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe(user.email)
    expect(res.body.accessToken).toBeTruthy()
    expect(res.body.refreshToken).toBeTruthy()
    expect(JSON.stringify(res.body)).not.toContain('passwordHash')
  })

  it('retorna 401 com senha errada', async () => {
    const user = await createUser()
    const res = await api().post('/auth/login').send({ email: user.email, password: 'errada' })

    expect(res.status).toBe(401)
    expect(res.body.accessToken).toBeUndefined()
  })

  it('retorna 401 com e-mail inexistente', async () => {
    const res = await api().post('/auth/login').send({ email: newEmail(), password: TEST_PASSWORD })

    expect(res.status).toBe(401)
    expect(res.body.accessToken).toBeUndefined()
  })
})

describe('GET /auth/me', () => {
  it('retorna 401 sem token', async () => {
    const res = await api().get('/auth/me')
    expect(res.status).toBe(401)
  })

  it('retorna 401 com token inválido', async () => {
    const res = await api().get('/auth/me').set('Authorization', bearer('token.invalido.aqui'))
    expect(res.status).toBe(401)
  })

  it('retorna 200 com o usuário autenticado e sem passwordHash', async () => {
    const user = await createUser({ name: 'Eu' })
    const session = await login(user.email)

    const res = await api().get('/auth/me').set('Authorization', bearer(session.accessToken))

    expect(res.status).toBe(200)
    expect(res.body.id).toBe(user.id)
    expect(res.body.email).toBe(user.email)
    expect(res.body).not.toHaveProperty('passwordHash')
  })
})

describe('POST /auth/refresh', () => {
  it('gera novos tokens e invalida o refresh token antigo (rotação)', async () => {
    const user = await createUser()
    const session = await login(user.email)

    const first = await api().post('/auth/refresh').send({ refreshToken: session.refreshToken })
    expect(first.status).toBe(200)
    expect(first.body.refreshToken).not.toBe(session.refreshToken)

    const reused = await api().post('/auth/refresh').send({ refreshToken: session.refreshToken })
    expect(reused.status).toBe(401)
  })

  it('dois refresh seguidos geram refresh tokens diferentes', async () => {
    const user = await createUser()
    const session = await login(user.email)

    const first = await api().post('/auth/refresh').send({ refreshToken: session.refreshToken })
    const second = await api().post('/auth/refresh').send({ refreshToken: first.body.refreshToken })

    expect(second.status).toBe(200)
    expect(second.body.refreshToken).not.toBe(first.body.refreshToken)
    expect(second.body.refreshToken).not.toBe(session.refreshToken)
  })

  it('o access token devolvido pelo refresh funciona em /auth/me', async () => {
    const user = await createUser()
    const session = await login(user.email)

    const refreshed = await api().post('/auth/refresh').send({ refreshToken: session.refreshToken })
    const me = await api().get('/auth/me').set('Authorization', bearer(refreshed.body.accessToken))

    expect(me.status).toBe(200)
    expect(me.body.id).toBe(user.id)
  })
})

describe('POST /auth/logout', () => {
  it('invalida o refresh token informado', async () => {
    const user = await createUser()
    const session = await login(user.email)

    const logout = await api().post('/auth/logout').send({ refreshToken: session.refreshToken })
    expect(logout.status).toBe(204)

    const refresh = await api().post('/auth/refresh').send({ refreshToken: session.refreshToken })
    expect(refresh.status).toBe(401)
  })
})
