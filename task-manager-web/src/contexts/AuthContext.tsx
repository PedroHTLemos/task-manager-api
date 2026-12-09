import { useState, useEffect } from 'react'
import type { ReactNode } from 'react'
import api from '../api/axios'
import { AuthContext } from './useAuth'
import type { User } from './useAuth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  // Com token salvo, a tela espera o /auth/me. Sem token, não há o que esperar.
  const [loading, setLoading] = useState(() => !!localStorage.getItem('accessToken'))

  useEffect(() => {
    const token = localStorage.getItem('accessToken')
    if (!token) return
    api.get('/auth/me')
      .then(({ data }) => setUser(data))
      .catch(() => localStorage.clear())
      .finally(() => setLoading(false))
  }, [])

  async function login(email: string, password: string) {
    const { data } = await api.post('/auth/login', { email, password })
    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
    setUser(data.user)
  }

  async function register(name: string, email: string, password: string) {
    const { data } = await api.post('/auth/register', { name, email, password })
    localStorage.setItem('accessToken', data.accessToken)
    localStorage.setItem('refreshToken', data.refreshToken)
    setUser(data.user)
  }

  function logout() {
    const refreshToken = localStorage.getItem('refreshToken')
    api.post('/auth/logout', { refreshToken }).catch(() => {})
    localStorage.clear()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
