import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { SENHA_FALSA_DE_TESTE } from './helpers'

// Roda o mesmo script que o workflow de reset executa, com a variável que ele recebe.
function rodarTrava(demoDatabaseUrl: string | undefined) {
  const env: NodeJS.ProcessEnv = { ...process.env }
  delete env.DEMO_DATABASE_URL
  if (demoDatabaseUrl !== undefined) env.DEMO_DATABASE_URL = demoDatabaseUrl

  return spawnSync('node', [path.resolve(__dirname, '../scripts/check-demo-db.mjs')], {
    env,
    encoding: 'utf8',
  })
}

const url = (banco: string) => `postgresql://usuario-de-teste:${SENHA_FALSA_DE_TESTE}@host-de-teste.exemplo/${banco}?sslmode=require`

describe('trava do reset da demo (scripts/check-demo-db.mjs)', () => {
  it('aceita um banco cujo nome termina em _demo', () => {
    const res = rodarTrava(url('orkest_demo'))

    expect(res.status).toBe(0)
    expect(res.stdout).toContain('orkest_demo')
  })

  it.each([
    ['o banco de testes', 'orkest_test'],
    ['o banco de desenvolvimento', 'orkest'],
    ['um banco que só contém _demo no meio', 'orkest_demo_copia'],
    ['o padrão do Neon', 'neondb'],
  ])('recusa %s', (_, banco) => {
    const res = rodarTrava(url(banco))

    expect(res.status).toBe(1)
    expect(res.stderr).toContain('precisa terminar em "_demo"')
  })

  it('recusa quando a variável não existe', () => {
    const res = rodarTrava(undefined)

    expect(res.status).toBe(1)
    expect(res.stderr).toContain('não está definida')
  })

  it('recusa uma URL que não é válida', () => {
    const res = rodarTrava('isto-nao-e-uma-url')

    expect(res.status).toBe(1)
    expect(res.stderr).toContain('não é uma URL válida')
  })

  it('recusa outro protocolo, mesmo com nome _demo', () => {
    const res = rodarTrava('mysql://usuario-de-teste:' + SENHA_FALSA_DE_TESTE + '@host-de-teste.exemplo/orkest_demo')

    expect(res.status).toBe(1)
    expect(res.stderr).toContain('protocolo postgresql://')
  })

  it('a mensagem de recusa não mostra a senha', () => {
    const res = rodarTrava(url('orkest'))

    expect(res.stderr).not.toContain(SENHA_FALSA_DE_TESTE)
  })
})
