/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['<rootDir>/tests/**/*.test.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }],
  },
  // Roda uma vez antes de tudo: aplica as migrations no banco de teste.
  globalSetup: '<rootDir>/tests/setup/global-setup.js',
  // Roda em cada arquivo de teste, antes de importar o app: carrega .env.test.
  setupFiles: ['<rootDir>/tests/setup/env.ts'],
  // Limpa as tabelas antes de cada teste e fecha o Prisma e o pg no fim do arquivo.
  setupFilesAfterEnv: ['<rootDir>/tests/setup/after-env.ts'],
  testTimeout: 20000,
}
