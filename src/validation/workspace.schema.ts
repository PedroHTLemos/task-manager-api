import { z } from 'zod'
import { requiredText } from './common'

// Criação e renomeação usam o mesmo corpo: só o nome.
const workspaceBody = z.object(
  {
    name: requiredText('Nome do workspace é obrigatório.', 'Nome do workspace deve ser texto.'),
  },
  { error: 'Corpo da requisição inválido.' }
)

export const createWorkspaceBody = workspaceBody
export const updateWorkspaceBody = workspaceBody
