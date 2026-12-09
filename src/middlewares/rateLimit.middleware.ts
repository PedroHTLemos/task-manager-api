import rateLimit from 'express-rate-limit'
import { positiveIntEnv } from '../config/settings'

// Conta só as respostas com erro (status 400 ou mais). Contador em memória, por instância. Em serverless cada instância tem o seu, então o limite
// não é compartilhado entre instâncias. Ver "Limitações conhecidas" no README.
export function createAuthRateLimiter(options: { windowMs: number; limit: number }) {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Só as tentativas que falham contam. Login válido não gasta o limite.
    skipSuccessfulRequests: true,
    message: { error: 'Muitas tentativas. Tente novamente mais tarde.' },
  })
}

export const authRateLimiter = createAuthRateLimiter({
  windowMs: positiveIntEnv('AUTH_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
  limit: positiveIntEnv('AUTH_RATE_LIMIT_MAX', 10),
})
