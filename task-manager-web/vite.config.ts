import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    tailwindcss(),
    react(),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // O interceptor do Axios monta a URL do refresh com essa variável.
    env: {
      VITE_API_URL: 'http://api.test',
    },
  },
})
