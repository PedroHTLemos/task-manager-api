import { z } from 'zod'
import { requiredText } from './common'

export const createWorkspaceBody = z.object(
  {
    name: requiredText('Nome do workspace é obrigatório.', 'Nome do workspace deve ser texto.'),
  },
  { error: 'Corpo da requisição inválido.' }
)
