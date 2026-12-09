// Credenciais do seed da demo (prisma/seed.ts). São públicas de propósito: a demo existe para qualquer visitante entrar.
export const DEMO_PASSWORD = 'demo1234'

// Os botões só preenchem o formulário. O login acontece quando o usuário clica em "Entrar".
export const DEMO_ACCOUNTS = [
  { label: 'Preencher como ADMIN', email: 'demo@orkest.com.br' },
  { label: 'Preencher como MEMBER', email: 'ana@orkest.com.br' },
] as const

export const DEMO_BANNER = 'Ambiente de demonstração. Os dados são reiniciados diariamente.'
