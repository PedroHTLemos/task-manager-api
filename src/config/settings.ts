// Configuração lida do ambiente. Os valores que mudam por requisição são lidos na hora, para os testes poderem trocá-los.

const DEV_CORS_ORIGINS = ['http://localhost:5173', 'http://localhost:5174']

// Lista separada por vírgula, com origens exatas. Sem a variável (ou com ela vazia), usa as de desenvolvimento.
export function parseCorsOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  return origins.length > 0 ? origins : DEV_CORS_ORIGINS
}

// Só o valor "false" desliga o cadastro. Sem a variável, o cadastro fica ligado.
export function registrationEnabled(): boolean {
  return process.env.REGISTRATION_ENABLED?.trim().toLowerCase() !== 'false'
}

// Quantos proxies ficam na frente da API. Sem a variável, false: X-Forwarded-For é ignorado.
// Só um inteiro positivo liga a leitura (na Vercel, 1). Qualquer outro valor vira false.
export function parseTrustProxy(value: string | undefined): number | false {
  const hops = Number(value?.trim())
  return Number.isInteger(hops) && hops >= 1 ? hops : false
}

// Inteiro positivo lido do ambiente, com valor padrão quando a variável falta ou é inválida.
export function positiveIntEnv(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}
