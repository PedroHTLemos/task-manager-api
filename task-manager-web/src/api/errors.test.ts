import { describe, it, expect } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import { getErrorMessage } from './errors'

const GENERIC = 'Não foi possível completar a ação. Tente novamente.'
const UNEXPECTED = 'Erro inesperado. Tente novamente.'

function responseError(status: number, data: unknown) {
  const response = { status, statusText: '', headers: {}, config: {}, data } as unknown as AxiosResponse
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, response)
}

describe('getErrorMessage (src/api/errors.ts)', () => {
  it('usa a mensagem do campo error da resposta', () => {
    const error = responseError(403, { error: 'Você só pode editar tarefas atribuídas a você.' })
    expect(getErrorMessage(error)).toBe('Você só pode editar tarefas atribuídas a você.')
  })

  it('usa a mensagem genérica quando a resposta não tem o campo error', () => {
    expect(getErrorMessage(responseError(500, { message: 'outro formato' }))).toBe(GENERIC)
    expect(getErrorMessage(responseError(500, ''))).toBe(GENERIC)
  })

  it('usa a mensagem genérica quando não há resposta (erro de rede)', () => {
    const networkError = new AxiosError('Network Error', 'ERR_NETWORK')
    expect(getErrorMessage(networkError)).toBe(GENERIC)
  })

  it('usa a mensagem de erro inesperado para o que não é erro do Axios', () => {
    expect(getErrorMessage(new Error('falha qualquer'))).toBe(UNEXPECTED)
    expect(getErrorMessage('texto solto')).toBe(UNEXPECTED)
    expect(getErrorMessage(undefined)).toBe(UNEXPECTED)
  })
})
