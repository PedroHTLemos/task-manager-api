import axios from 'axios'

// Mensagem que a API devolve em { error } ou um texto genérico, para mostrar na tela.
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error ?? 'Não foi possível completar a ação. Tente novamente.'
  }
  return 'Erro inesperado. Tente novamente.'
}
