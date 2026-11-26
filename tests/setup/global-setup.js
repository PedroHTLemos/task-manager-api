const { execSync } = require('node:child_process')
const { loadTestEnv } = require('./load-test-env')

module.exports = async function globalSetup() {
  loadTestEnv()
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: process.env,
  })
}
