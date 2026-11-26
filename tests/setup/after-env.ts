import prisma, { pool } from '../../src/prisma/client'

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE users, workspaces, members, tasks, refresh_tokens RESTART IDENTITY CASCADE'
  )
})

afterAll(async () => {
  await prisma.$disconnect()
  await pool.end()
})
