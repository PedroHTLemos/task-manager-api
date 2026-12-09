import { z } from 'zod'
import { requiredText } from './common'

export const registerBody = z.object(
  {
    name: requiredText('Nome é obrigatório.', 'Nome deve ser texto.'),
    email: requiredText('Email é obrigatório.', 'Email deve ser texto.'),
    password: requiredText('Senha é obrigatória.', 'Senha deve ser texto.').min(
      6,
      'Senha deve ter pelo menos 6 caracteres.'
    ),
  },
  { error: 'Corpo da requisição inválido.' }
)
