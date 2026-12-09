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

// Número de proxies à frente da API. Em produção, a Vercel é um proxy: 1.
export function parseTrustProxy(value: string | undefined): number | false {
  if (value?.trim().toLowerCase() === 'false') return false
  const hops = Number(value)
  return Number.isInteger(hops) && hops >= 0 ? hops : 1
}

// Inteiro positivo lido do ambiente, com valor padrão quando a variável falta ou é inválida.
export function positiveIntEnv(name: string, fallback: number): number {
  const value = Number(process.env[name])
  return Number.isInteger(value) && value > 0 ? value : fallback
}
