import { z } from 'zod'
import { TaskStatus } from '@prisma/client'

export const INVALID_STATUS_MESSAGE = `Status inválido. Use ${Object.values(TaskStatus).join(', ')}.`

const bodyMessage = 'Corpo da requisição inválido.'

// Texto ausente e texto de tipo errado geram mensagens diferentes.
const text = (field: string) =>
  z.string({
    error: (issue) => (issue.input === undefined ? `${field} é obrigatório.` : `${field} deve ser texto.`),
  })

export const createTaskBody = z.object(
  {
    title: text('Título').min(1, 'Título é obrigatório.'),
    description: z.string({ error: 'Descrição deve ser texto.' }).nullable().optional(),
    assigneeId: z.string({ error: 'Responsável deve ser texto ou null.' }).nullable().optional(),
  },
  { error: bodyMessage }
)

export const updateTaskBody = z.object(
  {
    title: z.string({ error: 'Título deve ser texto.' }).optional(),
    description: z.string({ error: 'Descrição deve ser texto.' }).nullable().optional(),
    status: z.enum(TaskStatus, { error: INVALID_STATUS_MESSAGE }).optional(),
    assigneeId: z.string({ error: 'Responsável deve ser texto ou null.' }).nullable().optional(),
  },
  { error: bodyMessage }
)
