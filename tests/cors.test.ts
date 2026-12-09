import { api } from './helpers'
import { parseCorsOrigins } from '../src/config/settings'

const ORIGEM_PERMITIDA = 'http://localhost:5173'
const ORIGEM_NAO_LISTADA = 'https://qualquer-coisa.vercel.app'

describe('CORS (src/app.ts)', () => {
  it('origem permitida recebe Access-Control-Allow-Origin', async () => {
    const res = await api().get('/health').set('Origin', ORIGEM_PERMITIDA)

    expect(res.status).toBe(200)
    expect(res.headers['access-control-allow-origin']).toBe(ORIGEM_PERMITIDA)
  })

  it('origem não listada não recebe Access-Control-Allow-Origin, mesmo sendo *.vercel.app', async () => {
    const res = await api().get('/health').set('Origin', ORIGEM_NAO_LISTADA)

    expect(res.status).toBe(200)
    expect(res.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('a resposta não libera credenciais, porque os tokens vão no header Authorization', async () => {
    const res = await api().get('/health').set('Origin', ORIGEM_PERMITIDA)

    expect(res.headers['access-control-allow-credentials']).toBeUndefined()
  })
})

describe('parseCorsOrigins (src/config/settings.ts)', () => {
  it('sem a variável usa as origens de desenvolvimento', () => {
    expect(parseCorsOrigins(undefined)).toEqual(['http://localhost:5173', 'http://localhost:5174'])
    expect(parseCorsOrigins('  ,  ')).toEqual(['http://localhost:5173', 'http://localhost:5174'])
  })

  it('lê a lista separada por vírgula, sem espaços nas pontas', () => {
    expect(parseCorsOrigins('https://a.example.com, https://b.example.com')).toEqual([
      'https://a.example.com',
      'https://b.example.com',
    ])
  })
})
