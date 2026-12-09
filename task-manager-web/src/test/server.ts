import { setupServer } from 'msw/node'

// Servidor de rede dos testes. Cada teste declara as respostas que precisa com server.use().
export const server = setupServer()
