import { z } from 'zod'

// Texto obrigatório. Campo ausente (ou vazio) e campo de tipo errado geram mensagens diferentes.
export function requiredText(missing: string, wrongType: string) {
  return z
    .string({ error: (issue) => (issue.input === undefined ? missing : wrongType) })
    .min(1, missing)
}
