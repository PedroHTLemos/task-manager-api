import { z } from 'zod'
import { requiredText } from './common'

export const inviteMemberBody = z.object(
  {
    email: requiredText('Email é obrigatório.', 'Email deve ser texto.'),
  },
  { error: 'Corpo da requisição inválido.' }
)
