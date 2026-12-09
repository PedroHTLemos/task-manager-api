import { parseTrustProxy } from '../src/config/settings'

describe('parseTrustProxy (src/config/settings.ts)', () => {
  it('sem a variável, não confia em X-Forwarded-For (false)', () => {
    expect(parseTrustProxy(undefined)).toBe(false)
  })

  it('"1" liga a leitura com um proxy à frente', () => {
    expect(parseTrustProxy('1')).toBe(1)
  })

  it('outro inteiro positivo também liga, com esse número de proxies', () => {
    expect(parseTrustProxy('2')).toBe(2)
  })

  it('"false" desliga', () => {
    expect(parseTrustProxy('false')).toBe(false)
  })

  it('valor inválido vira false, para não confiar no header por engano', () => {
    expect(parseTrustProxy('lixo')).toBe(false)
    expect(parseTrustProxy('')).toBe(false)
    expect(parseTrustProxy('-1')).toBe(false)
    expect(parseTrustProxy('1.5')).toBe(false)
    expect(parseTrustProxy('true')).toBe(false)
  })
})
