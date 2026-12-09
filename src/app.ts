import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.routes'
import workspaceRoutes from './routes/workspace.routes'
import memberRoutes from './routes/member.routes'
import taskRoutes from './routes/task.routes'
import { parseCorsOrigins, parseTrustProxy } from './config/settings'
import { notFoundHandler, errorHandler } from './middlewares/error.middleware'

const app = express()

// Não anuncia a stack (X-Powered-By: Express) em nenhuma resposta.
app.disable('x-powered-by')

// Atrás do proxy da Vercel, o IP do cliente está em X-Forwarded-For. Sem isso, o rate limit veria o IP do proxy.
app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY))

// Os tokens vão no header Authorization, não em cookie, então o CORS não precisa de credentials.
app.use(cors({
  origin: parseCorsOrigins(process.env.CORS_ORIGINS),
}))

app.use(express.json({ limit: '10kb' }))

app.get('/health', (req, res) => res.json({ status: 'ok' }))
app.use('/auth', authRoutes)
app.use('/workspaces', workspaceRoutes)
app.use('/workspaces/:workspaceId/members', memberRoutes)
app.use('/workspaces/:workspaceId/tasks', taskRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
