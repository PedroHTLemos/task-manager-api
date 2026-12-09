import { Request, Response, NextFunction } from 'express'

export function notFoundHandler(req: Request, res: Response) {
  return res.status(404).json({ error: 'Rota não encontrada.' })
}

// Handler central: registrado depois das rotas. Erro inesperado vira 500 genérico, sem stack trace.
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err)

  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido no corpo da requisição.' })
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Corpo da requisição grande demais.' })
  }

  console.error(err)
  return res.status(500).json({ error: 'Erro interno do servidor.' })
}
