import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import 'dotenv/config'

// Serverless: cada instância abre o seu pool. Um máximo pequeno evita esgotar o pooler da Neon.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
})

const adapter = new PrismaPg(pool)

const prisma = new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['query', 'error'] : ['error'],
})

export default prisma