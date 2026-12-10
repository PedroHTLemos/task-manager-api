import { z } from 'zod'
import { requiredText } from './common'

export const inviteMemberBody = z.object(
  {
    email: requiredText('Email é obrigatório.', 'Email deve ser texto.'),
    role: z.enum(['ADMIN', 'MEMBER'], { error: 'Papel inválido. Use ADMIN ou MEMBER.' }).optional(),
  },
  { error: 'Corpo da requisição inválido.' }
)

export const updateMemberRoleBody = z.object(
  {
    role: z.enum(['ADMIN', 'MEMBER'], { error: 'Role inválida. Use ADMIN ou MEMBER.' }),
  },
  { error: 'Role inválida. Use ADMIN ou MEMBER.' }
)
