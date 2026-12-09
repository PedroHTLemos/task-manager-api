// Flags de build do Vite: entram no bundle, então mudar o valor exige novo build na Vercel.
// Lidas na hora da chamada, para os testes poderem trocar os valores com vi.stubEnv.
export const isDemoMode = () => import.meta.env.VITE_DEMO_MODE === 'true'

// Padrão ligado. Só o valor "false" fecha o cadastro.
export const isRegistrationEnabled = () => import.meta.env.VITE_REGISTRATION_ENABLED !== 'false'
