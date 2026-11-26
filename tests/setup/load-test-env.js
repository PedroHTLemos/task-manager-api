// Carrega .env.test e garante que o banco de teste nunca seja o de desenvolvimento.
// A suíte faz TRUNCATE em todas as tabelas: rodar contra o banco errado apagaria dados.
const path = require('node:path')
const { config } = require('dotenv')

function loadTestEnv() {
  const result = config({ path: path.resolve(__dirname, '../../.env.test'), override: true, quiet: true })
  if (result.error) throw result.error

  const dbName = new URL(process.env.DATABASE_URL).pathname.replace(/^\//, '')
  if (!dbName.endsWith('_test')) {
    throw new Error(
      `Recusado: DATABASE_URL aponta para "${dbName}". A suíte só roda em bancos cujo nome termina com "_test".`
    )
  }
}

module.exports = { loadTestEnv }
