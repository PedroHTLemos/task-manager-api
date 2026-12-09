import express from 'express'
import request from 'supertest'
import { api, TEST_PASSWORD } from './helpers'
import { errorHandler, notFoundHandler } from '../src/middlewares/error.middleware'

describe('corpo da requisição e erros (src/app.ts)', () => {
  it('corpo acima do limite de 10kb retorna 413', async () => {
    const corpoGrande = JSON.stringify({ name: 'Ana', email: 'a@teste.com', password: TEST_PASSWORD, extra: 'x'.repeat(20_000) })

    const res = await api()
      .post('/auth/register')
      .set('Content-Type', 'application/json')
      .send(corpoGrande)

    expect(res.status).toBe(413)
    expect(res.body.error).toBe('Corpo da requisição grande demais.')
  })

  it('JSON malformado retorna 400 em JSON, sem stack trace', async () => {
    const res = await api()
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'JSON inválido no corpo da requisição.' })
  })

  it('rota inexistente retorna 404 em JSON', async () => {
    const res = await api().get('/rota-que-nao-existe')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Rota não encontrada.' })
  })
})

describe('handler de erro central', () => {
  it('erro inesperado vira 500 genérico, sem stack, e é logado no servidor', async () => {
    const app = express()
    app.get('/quebra', () => {
      throw new Error('segredo interno: detalhe que não pode sair na resposta')
    })
    app.use(notFoundHandler)
    app.use(errorHandler)
    const logado = jest.spyOn(console, 'error').mockImplementation(() => {})

    const res = await request(app).get('/quebra')

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Erro interno do servidor.' })
    expect(JSON.stringify(res.body)).not.toContain('segredo interno')
    expect(logado).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('segredo interno') }))
    logado.mockRestore()
  })

  it('erro async rejeitado chega ao handler central como 500', async () => {
    const app = express()
    app.get('/quebra-async', async () => {
      throw new Error('falha assíncrona')
    })
    app.use(notFoundHandler)
    app.use(errorHandler)
    const logado = jest.spyOn(console, 'error').mockImplementation(() => {})

    const res = await request(app).get('/quebra-async')

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Erro interno do servidor.' })
    logado.mockRestore()
  })
})
