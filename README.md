<div align="center">
  <h1>Orkest</h1>
  <p>Plataforma de gerenciamento de tarefas por equipe</p>
</div>

---

## Sobre o projeto

Orkest é uma aplicação fullstack de gerenciamento de tarefas por equipe, inspirada em ferramentas como Trello e Asana. Inclui autenticação com JWT, workspaces com papéis de Admin e Membro, e um quadro Kanban para acompanhar tarefas.

**Credenciais de demonstração** (criadas pelo seed em ambiente local, veja [prisma/seed.ts](prisma/seed.ts)):
- Email: `demo@taskmanager.com`
- Senha: `demo1234`

---

## Funcionalidades

- Autenticação com JWT (access token de 15 min + refresh token de 7 dias, com rotação a cada renovação)
- Registro e login com hash de senha via bcrypt
- Criação de workspaces e adição de membros por email (o usuário precisa já estar cadastrado)
- Controle de permissões por role (ADMIN / MEMBER)
- Board Kanban com drag and drop entre colunas
- CRUD de tarefas com atribuição de responsáveis
- API de tarefas com filtros por status e responsável (`?status=` e `?assigneeId=`)
- Estado vazio e skeleton loading na interface

---

## Stack

**Frontend**
- React 19 + TypeScript
- Tailwind CSS
- TanStack Query (cache, mutations, invalidação)
- React Router DOM
- @hello-pangea/dnd (drag and drop)
- Axios com interceptors para refresh token automático

**Backend**
- Node.js + Express + TypeScript
- Prisma ORM v7
- PostgreSQL
- JWT (jsonwebtoken) + bcryptjs
- ts-node

---

## Arquitetura

    orkest/
    ├── src/                       Backend
    │   ├── controllers/           Lógica de cada rota
    │   ├── middlewares/           Auth + controle de role
    │   ├── routes/                Definição das rotas
    │   ├── services/              Geração e validação de tokens
    │   └── prisma/                Cliente Prisma
    ├── prisma/
    │   ├── schema.prisma          Modelos do banco
    │   ├── migrations/            Histórico de migrations
    │   └── seed.ts                Dados de demonstração
    └── task-manager-web/          Frontend
        └── src/
            ├── api/               Configuração do axios
            ├── components/        Componentes reutilizáveis
            ├── contexts/          AuthContext
            ├── hooks/             useTasks, useWorkspaces
            ├── pages/             Login, Register, Dashboard
            └── routes/            PrivateRoute

---

## Como executar

**Pré-requisitos**
- Node.js 20.19+, 22.12+ ou 24+
- PostgreSQL em execução

**Backend** (na raiz do repositório)

```bash
git clone https://github.com/PedroHTLemos/task-manager-api.git
cd task-manager-api
cp .env.example .env
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev
```

No `.env`, preencha `DATABASE_URL` com a sua conexão PostgreSQL e troque `JWT_SECRET` e `JWT_REFRESH_SECRET` por valores próprios. A API sobe na porta `3333`.

**Frontend**

```bash
cd task-manager-web
cp .env.example .env
npm install
npm run dev
```

Acesse `http://localhost:5173`. O `.env` do frontend define `VITE_API_URL`, que aponta para a API (`http://localhost:3333` por padrão).

---

## Endpoints

Todas as rotas, exceto `/auth/register`, `/auth/login`, `/auth/refresh` e `/auth/logout`, exigem o header `Authorization: Bearer <accessToken>`.

**Autenticação**

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/auth/register` | Cadastro de usuário; retorna usuário e tokens |
| POST | `/auth/login` | Login; retorna usuário e tokens |
| POST | `/auth/refresh` | Gera novo access token e novo refresh token; o refresh token usado é invalidado |
| POST | `/auth/logout` | Remove o refresh token informado |
| GET | `/auth/me` | Dados do usuário autenticado |

**Workspaces**

| Método | Rota | Descrição | Permissão |
|--------|------|-----------|-----------|
| GET | `/workspaces` | Lista os workspaces em que o usuário é membro | Autenticado |
| POST | `/workspaces` | Cria workspace; o criador vira ADMIN | Autenticado |
| GET | `/workspaces/:workspaceId` | Detalhes, membros e contagem de tarefas | Membro do workspace |
| PUT | `/workspaces/:workspaceId` | Renomeia o workspace | ADMIN |
| DELETE | `/workspaces/:workspaceId` | Remove o workspace | ADMIN |

**Membros**

| Método | Rota | Descrição | Permissão |
|--------|------|-----------|-----------|
| GET | `/workspaces/:workspaceId/members` | Lista os membros | Membro do workspace |
| POST | `/workspaces/:workspaceId/members` | Adiciona um usuário já cadastrado pelo email, com role `MEMBER` ou `ADMIN` | ADMIN |
| PATCH | `/workspaces/:workspaceId/members/:memberId/role` | Altera o role de um membro | ADMIN |
| DELETE | `/workspaces/:workspaceId/members/:memberId` | Remove um membro | ADMIN |

**Tarefas**

| Método | Rota | Descrição | Permissão |
|--------|------|-----------|-----------|
| GET | `/workspaces/:workspaceId/tasks` | Lista tarefas; aceita `status` e `assigneeId` como filtros | Membro do workspace |
| GET | `/workspaces/:workspaceId/tasks/:taskId` | Detalhe de uma tarefa | Membro do workspace |
| POST | `/workspaces/:workspaceId/tasks` | Cria tarefa | Membro do workspace |
| PATCH | `/workspaces/:workspaceId/tasks/:taskId` | Atualiza tarefa | Membro; ADMIN, ou MEMBER somente se for o responsável |
| DELETE | `/workspaces/:workspaceId/tasks/:taskId` | Remove tarefa | ADMIN |

**Papéis**
- Todas as rotas de `/workspaces/:workspaceId` exigem ser membro daquele workspace. Quem não é membro recebe `403`, mesmo estando autenticado.
- **ADMIN**: gerencia o workspace, os membros e remove tarefas.
- **MEMBER**: edita apenas as tarefas atribuídas a si. Pode reatribuir a própria tarefa a outro membro (intencional).
- O dono do workspace não pode ter o role alterado nem ser removido.
- Convites não são enviados por email: o ADMIN adiciona diretamente um usuário já cadastrado.

---

## Testes

A API tem uma suíte de **62 testes de integração** (Jest + ts-jest + Supertest) que sobem o app exportado de [src/app.ts](src/app.ts) sem abrir servidor e rodam contra um PostgreSQL real.

| Arquivo | Testes | Cobre |
|---------|--------|-------|
| [tests/auth.test.ts](tests/auth.test.ts) | 16 | Registro (400, 409, sem `passwordHash`), login (401 com senha errada e e-mail inexistente), `/auth/me` sem/com token inválido, rotação do refresh token, logout invalidando o refresh token |
| [tests/workspaces.test.ts](tests/workspaces.test.ts) | 12 | Criador vira ADMIN, listagem só com workspaces do usuário, 403 para não membro, PUT/DELETE por MEMBER (403) e por ADMIN, DELETE em cascata de tarefas e membros |
| [tests/members.test.ts](tests/members.test.ts) | 15 | Só ADMIN convida, altera role ou remove; 404 para e-mail inexistente; 409 para membro repetido; dono protegido (403); `memberId` de outro workspace (404); remover membro desatribui as tarefas dele só no workspace |
| [tests/tasks.test.ts](tests/tasks.test.ts) | 19 | Criação (400 sem título, com responsável que não é membro ou com `assigneeId` vazio), filtros `status` e `assigneeId`, 404 para tarefa de outro workspace, MEMBER só edita as próprias tarefas e pode reatribuí-las, só ADMIN exclui, 403 para não membro em todas as rotas, e 3 testes de regressão |

**Como rodar localmente**

Pré-requisito: Docker. O banco de teste sobe em `localhost:5433` (para não colidir com o Postgres de desenvolvimento) e usa os valores de [.env.test](.env.test), que é versionado por conter apenas valores de teste.

```bash
npm run test:db:up   # sobe o Postgres 16 de teste (docker-compose.test.yml)
npm test             # aplica as migrations, roda os testes em série e fecha as conexões
npm run test:db:down # derruba o banco de teste e descarta os dados
```

Antes de cada teste, as tabelas são limpas com `TRUNCATE ... CASCADE`. A suíte se recusa a rodar se o nome do banco não terminar em `_test`, para nunca apagar dados de desenvolvimento. Os testes rodam com `--runInBand` porque compartilham o mesmo banco.

No CI ([.github/workflows/tests.yml](.github/workflows/tests.yml)), a mesma suíte roda em push e pull request com Node 20 e 22 e um serviço `postgres:16`.

**Bugs encontrados pelos testes e corrigidos**

- `PATCH /tasks/:taskId` aceitava `assigneeId` de quem não é membro do workspace; agora retorna `400`, como na criação.
- `POST /tasks` com `assigneeId: ""` causava `500`; agora retorna `400`, com a mesma validação do `PATCH` (função compartilhada).
- Remover um membro deixava as tarefas dele apontando para um usuário fora do workspace; agora a remoção e a desatribuição (`assigneeId = null`) rodam na mesma transação.
- Status inválido no `PATCH` de tarefa ou no filtro `?status=` causava `500`; agora retorna `400` com a lista de valores aceitos.
- `prisma/client.ts` (raiz) era uma cópia não usada de `src/prisma/client.ts`, e foi removido.

---

## Autor

**Pedro Henrique Torisu Lemos**

[![GitHub](https://img.shields.io/badge/GitHub-PedroHTLemos-181717?style=flat&logo=github)](https://github.com/PedroHTLemos)
