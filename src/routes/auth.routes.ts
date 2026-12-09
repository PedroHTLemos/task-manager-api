import { Router, RequestHandler, Response } from 'express'
import { register, login, refresh, logout } from '../controllers/auth.controller'
import { authenticate, AuthRequest } from '../middlewares/auth.middleware'
import { authRateLimiter } from '../middlewares/rateLimit.middleware'
import prisma from '../prisma/client'

// O limiter entra como parâmetro para o teste poder usar um limite baixo sem mexer nas variáveis de ambiente.
export function createAuthRouter(limiter: RequestHandler = authRateLimiter) {
  const router = Router()

  router.post('/register', limiter, register)
  router.post('/login', limiter, login)
  router.post('/refresh', refresh)
  router.post('/logout', logout)

  router.get('/me', authenticate, async (req, res: Response) => {
    const user = await prisma.user.findUnique({
      where: { id: (req as AuthRequest).userId },
      select: { id: true, name: true, email: true, createdAt: true },
    })
    res.json(user)
  })

  return router
}

export default createAuthRouter()
