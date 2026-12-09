import express from 'express'
import request from 'supertest'
import { createAuthRouter } from '../src/routes/auth.routes'
import { createAuthRateLimiter } from '../src/middlewares/rateLimit.middleware'
import { TEST_PASSWORD, SENHA_FALSA_DE_TESTE, createUser } from './helpers'

// App mínimo com limite de 2 tentativas por janela. O app real usa AUTH_RATE_LIMIT_MAX (1000 no .env.test).
function appComLimite(limit: number) {
  const app = express()
  app.use(express.json())
  app.use('/auth', createAuthRouter(createAuthRateLimiter({ windowMs: 60_000, limit })))
  return app
}

describe('limite de tentativas em /auth/login e /auth/register', () => {
  it('na terceira tentativa de login dentro da janela responde 429', async () => {
    const app = appComLimite(2)
    const corpo = { email: 'inexistente@teste.com', password: SENHA_FALSA_DE_TESTE }

    const primeira = await request(app).post('/auth/login').send(corpo)
    const segunda = await request(app).post('/auth/login').send(corpo)
    const terceira = await request(app).post('/auth/login').send(corpo)

    expect(primeira.status).toBe(401)
    expect(segunda.status).toBe(401)
    expect(terceira.status).toBe(429)
    expect(terceira.body.error).toBe('Muitas tentativas. Tente novamente mais tarde.')
  })

  it('o cadastro compartilha o mesmo limite do login', async () => {
    const app = appComLimite(1)

    await request(app).post('/auth/login').send({ email: 'a@teste.com', password: SENHA_FALSA_DE_TESTE })
    const res = await request(app)
      .post('/auth/register')
      .send({ name: 'Ana', email: 'b@teste.com', password: TEST_PASSWORD })

    expect(res.status).toBe(429)
  })

  it('o limite não bloqueia as rotas que não são de login ou cadastro', async () => {
    const app = appComLimite(1)

    await request(app).post('/auth/login').send({})
    const res = await request(app).post('/auth/refresh').send({})

    expect(res.status).toBe(400)
  })

  it('logins com sucesso não contam: três seguidos passam, e depois as falhas chegam a 429', async () => {
    const app = appComLimite(2)
    const user = await createUser()

    for (let i = 0; i < 3; i++) {
      const ok = await request(app).post('/auth/login').send({ email: user.email, password: TEST_PASSWORD })
      expect(ok.status).toBe(200)
    }

    const corpoErrado = { email: user.email, password: SENHA_FALSA_DE_TESTE }
    const falha1 = await request(app).post('/auth/login').send(corpoErrado)
    const falha2 = await request(app).post('/auth/login').send(corpoErrado)
    const falha3 = await request(app).post('/auth/login').send(corpoErrado)

    expect(falha1.status).toBe(401)
    expect(falha2.status).toBe(401)
    expect(falha3.status).toBe(429)
  })
})
