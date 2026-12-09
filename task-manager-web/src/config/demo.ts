// Credenciais do seed da demo (prisma/seed.ts). São públicas de propósito: a demo existe para qualquer visitante entrar.
export const DEMO_PASSWORD = 'demo1234'

export const DEMO_ACCOUNTS = [
  { label: 'Entrar como ADMIN', email: 'demo@taskmanager.com' },
  { label: 'Entrar como MEMBER', email: 'ana@taskmanager.com' },
] as const

export const DEMO_BANNER = 'Ambiente de demonstração. Os dados são reiniciados diariamente.'
