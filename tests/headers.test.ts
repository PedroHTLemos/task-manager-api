import { api } from './helpers'

describe('cabeçalhos das respostas (src/app.ts)', () => {
  it('não envia X-Powered-By, para não anunciar a stack', async () => {
    const res = await api().get('/health')

    expect(res.status).toBe(200)
    expect(res.headers['x-powered-by']).toBeUndefined()
  })

  it('também não envia X-Powered-By em respostas de erro', async () => {
    const res = await api().get('/rota-que-nao-existe')

    expect(res.status).toBe(404)
    expect(res.headers['x-powered-by']).toBeUndefined()
  })
})
