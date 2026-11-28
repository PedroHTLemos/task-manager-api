import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Uma única renovação em andamento. Requisições que recebem 401 enquanto ela
// roda esperam a mesma Promise, em vez de enviar o mesmo refresh token de novo.
let refreshing: Promise<{ accessToken: string; refreshToken: string }> | null = null

function renewSession() {
  if (!refreshing) {
    const refreshToken = localStorage.getItem('refreshToken')
    if (!refreshToken) {
      return Promise.reject(new Error('Sem refresh token.'))
    }
    refreshing = axios
      .post(`${import.meta.env.VITE_API_URL}/auth/refresh`, { refreshToken })
      .then(({ data }) => {
        localStorage.setItem('accessToken', data.accessToken)
        localStorage.setItem('refreshToken', data.refreshToken)
        return data
      })
      .finally(() => {
        refreshing = null
      })
  }
  return refreshing
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true

      // A requisição saiu com um token que já foi substituído por outra renovação:
      // basta repetir com o token atual, sem novo refresh.
      const current = localStorage.getItem('accessToken')
      if (current && original.headers.Authorization !== `Bearer ${current}`) {
        original.headers.Authorization = `Bearer ${current}`
        return api(original)
      }

      try {
        const data = await renewSession()
        original.headers.Authorization = `Bearer ${data.accessToken}`
        return api(original)
      } catch {
        localStorage.clear()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
