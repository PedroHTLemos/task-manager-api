# Orkest

[![Tests](https://github.com/PedroHTLemos/task-manager-api/actions/workflows/tests.yml/badge.svg)](https://github.com/PedroHTLemos/task-manager-api/actions/workflows/tests.yml)

Gerenciador de tarefas por equipe. Organiza o trabalho em workspaces, com papéis de ADMIN e MEMBER, e um quadro Kanban para acompanhar as tarefas. Feito para times pequenos que precisam controlar quem pode criar, editar e excluir tarefas.

Projeto de portfólio, executado localmente. Não há deploy público.

![Kanban do Orkest](docs/prints/02-kanban.png)

> Projetos complementares: [API de Pedidos e Estoque](https://github.com/PedroHTLemos/api-pedidos-estoque-spring) e [AsyncTask Hub](https://github.com/PedroHTLemos/async-task-hub).

## Destaques

- **62 testes de integração contra PostgreSQL 16 real**, sem mocks do Prisma, rodando no CI com Node 20 e 22 ([Testes](#testes)).
- **4 bugs reais encontrados pelos testes e corrigidos** ([Bugs encontrados pelos testes](#bugs-encontrados-pelos-testes)).
- **Rotação de refresh token.** Cada refresh invalida o token usado ([decisão 1](#1-rotação-de-refresh-token)).
- **Permissão por workspace.** Usuário autenticado que não é membro recebe 403 ([decisão 2](#2-pertencimento-ao-workspace-no-middleware)).
- **Guarda na suíte.** Os testes se recusam a rodar se o banco não terminar em `_test` ([decisão 4](#4-testes-de-integração-com-postgres-real)).

## Stack

| Categoria | Tecnologia e versão |
|---|---|
| Back-end: linguagem | TypeScript 6.0.3 |
| Back-end: framework HTTP | Express 5.2.1 |
| Back-end: ORM | Prisma 7.7.0, com `@prisma/adapter-pg` 7.7.0 |
| Back-end: banco de dados | PostgreSQL 16 |
| Back-end: autenticação | jsonwebtoken 9.0.3 (JWT) e bcryptjs 3.0.3 |
| Back-end: execução | tsx 4.21.0 (`npm run dev`) e ts-node 10.9.2 (`npm start`) |
| Back-end: testes | Jest 30.5.2, ts-jest 29.4.15 e Supertest 7.3.2 |
| Front-end: linguagem | TypeScript 6.0.3 |
| Front-end: biblioteca de interface | React 19.2.5 |
| Front-end: build | Vite 8.0.8 |
| Front-end: estilo | Tailwind CSS 4.2.3 |
| Front-end: dados e cache | TanStack Query 5.99.0 |
| Front-end: HTTP | Axios 1.15.0 |
| Front-end: rotas | React Router DOM 7.14.1 |
| Front-end: drag and drop | @hello-pangea/dnd 18.0.1 |
| Front-end: lint | ESLint 9.39.4 |

## Sumário

- [Destaques](#destaques)
- [Stack](#stack)
- [Sumário](#sumário)
- [Arquitetura](#arquitetura)
  - [Fluxo de uma requisição](#fluxo-de-uma-requisição)
  - [Modelo de dados](#modelo-de-dados)
  - [Refresh de token](#refresh-de-token)
  - [Estrutura de pastas](#estrutura-de-pastas)
- [Funcionalidades](#funcionalidades)
- [Endpoints](#endpoints)
- [Decisões técnicas](#decisões-técnicas)
- [Limitações conhecidas](#limitações-conhecidas)
- [Demonstração](#demonstração)
- [Como rodar](#como-rodar)
- [Configuração](#configuração)
- [Testes](#testes)
- [CI](#ci)
- [Próximos passos](#próximos-passos)

## Arquitetura

### Fluxo de uma requisição

```mermaid
flowchart LR
    Front["React<br/>TanStack Query + Axios"] -->|"HTTP JSON com Bearer"| Rotas
    subgraph API["API Express"]
        Rotas["Rotas"] --> Auth["Middleware authenticate<br/>valida o access token"]
        Auth --> Papel["Middleware requireMember ou requireRole<br/>consulta members"]
        Papel --> Ctrl["Controllers"]
    end
    Ctrl --> Prisma["Prisma Client"]
    Prisma --> PG[("PostgreSQL")]
```

As rotas `/auth/register`, `/auth/login`, `/auth/refresh` e `/auth/logout` não passam pelo middleware de autenticação. As rotas de `/workspaces/:workspaceId` passam por `requireMember` ou `requireRole`, que consulta a tabela `members` a cada requisição.

### Modelo de dados

Derivado de [prisma/schema.prisma](prisma/schema.prisma). Os nomes são os das tabelas no banco (`@map`), e os tipos seguem a migration [prisma/migrations/20260415021028_init/migration.sql](prisma/migrations/20260415021028_init/migration.sql).

```mermaid
erDiagram
    users {
        text id PK
        text name
        text email UK
        text password_hash
        timestamp created_at
        timestamp updated_at
    }
    workspaces {
        text id PK
        text name
        text owner_id FK
        timestamp created_at
        timestamp updated_at
    }
    members {
        text id PK
        text user_id FK
        text workspace_id FK
        role role "ADMIN ou MEMBER"
        timestamp joined_at
    }
    tasks {
        text id PK
        text title
        text description
        task_status status "TODO, IN_PROGRESS ou DONE"
        text workspace_id FK
        text assignee_id FK
        text creator_id FK
        timestamp created_at
        timestamp updated_at
    }
    refresh_tokens {
        text id PK
        text token UK
        text user_id FK
        timestamp expires_at
        timestamp created_at
    }

    users ||--o{ workspaces : "é dono de"
    users ||--o{ members : "é membro de"
    workspaces ||--o{ members : "tem"
    workspaces ||--o{ tasks : "contém"
    users |o--o{ tasks : "é responsável por"
    users ||--o{ tasks : "criou"
    users ||--o{ refresh_tokens : "possui"
```

- A dupla `(user_id, workspace_id)` de `members` é única. Um usuário aparece uma vez em cada workspace.
- `tasks.assignee_id` é opcional. Ao remover um membro, as tarefas dele ficam sem responsável (ver [decisão 3](#3-remoção-de-membro-e-desatribuição-na-mesma-transação)).
- Excluir um workspace apaga em cascata os membros e as tarefas.

### Refresh de token

Sequência de uma requisição feita com access token expirado. O interceptor está em [task-manager-web/src/api/axios.ts](task-manager-web/src/api/axios.ts) e a rotação está na função `refresh` de [src/controllers/auth.controller.ts](src/controllers/auth.controller.ts). A geração e a verificação dos tokens ficam em [src/services/token.service.ts](src/services/token.service.ts).

```mermaid
sequenceDiagram
    participant R as React (Axios)
    participant A as API (Express)
    participant DB as PostgreSQL

    R->>A: GET /workspaces/:id/tasks com access token expirado
    A-->>R: 401 "Token inválido ou expirado."
    Note over R: interceptor marca _retry e lê o refreshToken do localStorage
    R->>A: POST /auth/refresh com o refreshToken
    A->>DB: busca o refresh token na tabela refresh_tokens
    alt token não encontrado ou expirado
        A-->>R: 401 "Refresh token inválido ou expirado."
        Note over R: limpa o localStorage e redireciona para /login
    else token encontrado
        A->>A: verifica a assinatura com JWT_REFRESH_SECRET
        A->>DB: apaga o refresh token usado
        A->>DB: grava o novo refresh token
        A-->>R: 200 com novo accessToken e novo refreshToken
        Note over R: grava os dois tokens no localStorage
        R->>A: nova tentativa de GET com o novo accessToken
        A-->>R: 200 com as tarefas
    end
```

Se o `localStorage` não tiver refresh token, o interceptor limpa o armazenamento e redireciona para `/login` sem chamar a API.

### Estrutura de pastas

```
task-manager-api/
├── src/                           Backend
│   ├── app.ts                     App Express, CORS e rotas (exportado para os testes)
│   ├── server.ts                  Sobe o app na porta PORT
│   ├── controllers/               Lógica de cada rota
│   ├── middlewares/               Auth (authenticate) + controle de role (requireRole, requireMember)
│   ├── routes/                    Definição das rotas
│   ├── services/                  Geração e validação de tokens
│   ├── prisma/                    Cliente Prisma
│   └── types/                     Tipos das variáveis de ambiente
├── prisma/
│   ├── schema.prisma              Modelos do banco
│   ├── migrations/                Histórico de migrations
│   └── seed.ts                    Dados de demonstração
├── tests/                         Testes de integração (Jest + Supertest)
│   ├── setup/                     Migrations, variáveis de teste e limpeza das tabelas
│   └── helpers/                   Criação de usuários, workspaces e tarefas
├── docs/prints/                   Capturas usadas neste README
├── docker-compose.test.yml        Postgres 16 da suíte de testes
├── .github/workflows/tests.yml    CI
└── task-manager-web/              Frontend
    └── src/
        ├── api/                   Configuração do axios (interceptor de refresh)
        ├── components/            Componentes reutilizáveis
        ├── contexts/              AuthContext
        ├── hooks/                 useTasks, useWorkspaces
        ├── pages/                 Login, Register, Dashboard
        └── routes/                PrivateRoute
```

## Funcionalidades

**Autenticação**
- Autenticação com JWT (access token de 15 min + refresh token de 7 dias, com rotação a cada renovação)
- Registro e login com hash de senha via bcrypt

**Workspaces e membros**
- Criação de workspaces, na interface e na API, e adição de membros por email (o usuário precisa já estar cadastrado; a adição de membros existe só na API)
- Controle de permissões por role (ADMIN / MEMBER)

**Tarefas**
- Board Kanban com drag and drop entre colunas. Soltar uma tarefa em outra coluna envia um `PATCH` com o novo status
- CRUD de tarefas com atribuição de responsáveis (pela API; o formulário de nova tarefa não tem campo de responsável)
- API de tarefas com filtros por status e responsável (`?status=` e `?assigneeId=`)

**Front-end**
- Telas de login, cadastro e painel (Dashboard)
- Estado vazio e skeleton loading na interface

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

## Decisões técnicas

Cada decisão segue o mesmo formato: problema, decisão, alternativa descartada (quando houve) e como foi verificada.

### 1. Rotação de refresh token

- **Problema:** um refresh token que pudesse ser usado mais de uma vez permitiria renovar a sessão com um token copiado.
- **Decisão:** cada refresh token é gravado na tabela `refresh_tokens`, com `token` único e `expires_at`. Em `POST /auth/refresh`, o token é buscado no banco, checado quanto à expiração, verificado com `JWT_REFRESH_SECRET`, apagado e substituído por um par novo. Cada refresh token recebe um `jwtid` com UUID, então dois tokens emitidos em sequência nunca são iguais. `POST /auth/logout` apaga o token informado. Do lado do cliente, os dois tokens ficam no `localStorage`.
- **Como foi verificado:** `gera novos tokens e invalida o refresh token antigo (rotação)`, `dois refresh seguidos geram refresh tokens diferentes` e `invalida o refresh token informado`, em [tests/auth.test.ts](tests/auth.test.ts). A limitação com requisições concorrentes está em [Limitações conhecidas](#limitações-conhecidas).

### 2. Pertencimento ao workspace no middleware

- **Problema:** toda rota de `/workspaces/:workspaceId` precisa checar se o usuário é membro e qual é o role. Repetir essa checagem em cada controller deixa espaço para esquecer uma delas.
- **Decisão:** `requireRole(...)`, em [src/middlewares/role.middleware.ts](src/middlewares/role.middleware.ts), busca o registro em `members` pela chave `userId_workspaceId`. Sem registro, responde 403 `"Você não é membro deste workspace."`. Com role fora da lista permitida, responde 403 `"Permissão insuficiente."`. `requireMember` é `requireRole('ADMIN', 'MEMBER')`. Os routers de tarefas e de membros chamam `router.use(requireMember)`, então a checagem cobre todas as rotas deles. Os controllers não repetem a checagem de pertencimento, com uma exceção: `updateTask` consulta `members` de novo, porque a regra de MEMBER depende do role. Esse segundo acesso é redundante para o pertencimento.
- **Como foi verificado:** `retorna 403 para quem não é membro` (`GET /workspaces/:workspaceId`), `retorna 403 para não membro` (membros) e `recebe 403 em todas as rotas de tarefas` (tarefas), nos arquivos [tests/workspaces.test.ts](tests/workspaces.test.ts), [tests/members.test.ts](tests/members.test.ts) e [tests/tasks.test.ts](tests/tasks.test.ts).

### 3. Remoção de membro e desatribuição na mesma transação

- **Problema:** remover um membro sem tocar nas tarefas dele deixava `assigneeId` apontando para um usuário que não pertencia mais ao workspace.
- **Decisão:** `removeMember`, em [src/controllers/member.controller.ts](src/controllers/member.controller.ts), executa `prisma.$transaction([...])` com duas operações: `task.updateMany` zera o `assigneeId` das tarefas do workspace atribuídas ao membro, e `member.delete` remove o vínculo. Se uma das operações falhar, nenhuma é gravada. O dono do workspace não pode ser removido (403).
- **Como foi verificado:** `a tarefa continua existindo com assigneeId null; outros workspaces não são afetados`, em [tests/members.test.ts](tests/members.test.ts). O teste confere o resultado. Não há teste que force uma falha no meio da transação, então a atomicidade está verificada pelo código, não por um teste de falha.

### 4. Testes de integração com Postgres real

- **Problema:** um mock do Prisma aceita qualquer resposta e não executa SQL. Ele não pega erros de banco, como os do `assigneeId` inválido (ver [Bugs encontrados pelos testes](#bugs-encontrados-pelos-testes)).
- **Decisão:**
  - [tests/setup/global-setup.js](tests/setup/global-setup.js) roda `npx prisma migrate deploy` uma vez, antes da suíte.
  - [tests/setup/load-test-env.js](tests/setup/load-test-env.js) carrega [.env.test](.env.test) e recusa o banco cujo nome não termina em `_test`. A suíte faz `TRUNCATE` nas tabelas, então rodar contra o banco de desenvolvimento apagaria dados.
  - [tests/setup/after-env.ts](tests/setup/after-env.ts) executa `TRUNCATE ... RESTART IDENTITY CASCADE` em `users`, `workspaces`, `members`, `tasks` e `refresh_tokens` antes de cada teste.
  - `npm test` roda com `--runInBand`, porque os arquivos compartilham o mesmo banco.
  - [docker-compose.test.yml](docker-compose.test.yml) usa `tmpfs`, então os dados somem ao derrubar o container.
- **Como foi verificado:** a guarda foi testada em uma cópia descartável do projeto, com `DATABASE_URL` apontando para `orkest_demo`. O `npm test` parou na `globalSetup` com a mensagem `Recusado: DATABASE_URL aponta para "orkest_demo". A suíte só roda em bancos cujo nome termina com "_test".`. Com o banco correto, os 62 testes passam (ver [Testes](#testes)).

### 5. Validação de assigneeId compartilhada entre criação e edição

- **Problema:** antes da correção, só a criação validava o responsável. A criação ignorava `assigneeId: ""` (a checagem era `if (assigneeId)`) e respondia 500. A edição não validava o responsável, então aceitava um usuário que não é membro do workspace.
- **Decisão:** `findAssigneeError(workspaceId, assigneeId)`, em [src/controllers/task.controller.ts](src/controllers/task.controller.ts), é chamada pela criação e pela edição. `null` ou `undefined` significa sem responsável e é aceito. Qualquer outro valor precisa ter um registro em `members` no workspace. Se não tiver, a função devolve `"Responsável não é membro deste workspace."`, com 400. String vazia não é membro, então também recebe 400.
- **Como foi verificado:** `retorna 400 quando assigneeId é string vazia` e `retorna 400 quando o responsável não é membro do workspace` (criação), e `PATCH com assigneeId de quem não é membro retorna 400 e não altera a tarefa` (edição), em [tests/tasks.test.ts](tests/tasks.test.ts).

## Limitações conhecidas

- **Requisições concorrentes com token expirado derrubam a sessão.** O interceptor do Axios não tem fila de refresh. Se duas requisições recebem 401 ao mesmo tempo, as duas chamam `POST /auth/refresh` com o mesmo token. A primeira renova a sessão. A segunda recebe 401, e o interceptor limpa o `localStorage` e redireciona para `/login`. Verificado com duas chamadas simultâneas a `/auth/refresh` com o mesmo token: em 3 de 3 execuções, uma respondeu 200 e a outra 401.
- **Tokens no `localStorage`.** `accessToken` e `refreshToken` ficam no `localStorage` ([task-manager-web/src/api/axios.ts](task-manager-web/src/api/axios.ts) e [task-manager-web/src/contexts/AuthContext.tsx](task-manager-web/src/contexts/AuthContext.tsx)). Qualquer script que rode na página pode lê-los.
- **Sem limite de tentativas de login.** Não há pacote de rate limit em `package.json` nem middleware de limite em [src/app.ts](src/app.ts).
- **Logout não revoga o access token.** `POST /auth/logout` apaga só o refresh token. O access token continua válido até expirar, em até 15 min.
- **Validação de entrada incompleta.** Não há biblioteca de validação de schema, e os tipos dos campos não são checados. Um título numérico chega ao Prisma e responde 500: `POST /workspaces/:workspaceId/tasks` com `{"title": 123}` retornou `{"error":"Erro interno do servidor."}` com HTTP 500.
- **Listagem de tarefas sem paginação.** `GET /workspaces/:workspaceId/tasks` devolve todas as tarefas do workspace.
- **A interface não reflete as permissões.** O botão × de exclusão aparece em todos os cartões, inclusive para MEMBER (ver [print 04](docs/prints/04-member-kanban.png)). A API responde 403, mas a interface não mostra a mensagem, porque as mutações do front não têm `onError`. Arrastar uma tarefa de outro responsável também falha em silêncio.
- **Front sem seletor de responsável e sem tela de membros.** A atribuição de responsável e a adição de membros existem só na API.
- **Convite sem email.** Só é possível adicionar um usuário já cadastrado. `POST /workspaces/:workspaceId/members` responde 404 para e-mail inexistente. Não há envio de email no código.
- **Front-end sem testes.** `task-manager-web` não tem script de teste nem arquivo de teste.
- **Sem deploy.** O CI não tem job de deploy, e o repositório não tem configuração de deploy. O projeto roda localmente.
- **Sem docker-compose da aplicação.** [docker-compose.test.yml](docker-compose.test.yml) sobe só o Postgres da suíte de testes. A API e o front rodam com Node e um PostgreSQL local.
- **Origens de CORS fixas no código.** Em [src/app.ts](src/app.ts), as origens são `localhost:5173`, `localhost:5174` e `*.vercel.app`, sem variável de ambiente.

## Demonstração

Capturas feitas em 1440x900, com a API em `localhost:3333` e o front em `localhost:5173`, usando os dados do seed. Credencial de demonstração: `demo@taskmanager.com` / `demo1234`.

**Login.** Tela de entrada.

![Login](docs/prints/01-login.png)

**Kanban.** Visão do ADMIN no workspace "Projeto Portfólio", com tarefas nas três colunas.

![Kanban](docs/prints/02-kanban.png)

**Nova tarefa.** O diálogo tem título e descrição. Não tem campo de responsável.

![Nova tarefa](docs/prints/03-nova-tarefa.png)

**MEMBER.** Ana Silva, com role MEMBER, no mesmo quadro. O × aparece ao passar o mouse sobre o cartão, mesmo sem permissão de exclusão. A API responde 403 (ver exemplos abaixo).

![Kanban como MEMBER](docs/prints/04-member-kanban.png)

### Exemplos reais de API

Respostas capturadas contra a API em execução local, com o seed. Tokens e listas foram abreviados.

**Login (`POST /auth/login`)**

```bash
curl -s -X POST http://localhost:3333/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@taskmanager.com","password":"demo1234"}'
```

```json
{
  "user": { "id": "144b1c77-e7b8-433d-906f-b3125f9d1e43", "name": "Conta Demo", "email": "demo@taskmanager.com" },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ..."
}
```

**Criação de tarefa (`POST /workspaces/:workspaceId/tasks`, 201)**

```bash
curl -s -X POST http://localhost:3333/workspaces/<workspaceId>/tasks \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Revisar README do Orkest","description":"Conferir os números do README","assigneeId":null}'
```

```json
{
  "id": "a4c24f0b-f8e8-453a-995a-1f1fb9427692",
  "title": "Revisar README do Orkest",
  "description": "Conferir os números do README",
  "status": "TODO",
  "workspaceId": "ddee7c38-8d17-45e4-935e-559adf32e491",
  "assigneeId": null,
  "creatorId": "144b1c77-e7b8-433d-906f-b3125f9d1e43",
  "createdAt": "2026-11-28T00:43:51.809Z",
  "updatedAt": "2026-11-28T00:43:51.809Z",
  "assignee": null,
  "creator": { "id": "144b1c77-e7b8-433d-906f-b3125f9d1e43", "name": "Conta Demo", "email": "demo@taskmanager.com" }
}
```

A tarefa foi criada para a captura e depois removida, para o quadro voltar ao estado do seed.

**Não membro (`GET /workspaces/:workspaceId/tasks`, 403)**

Requisição feita com o token de um usuário autenticado que não pertence ao workspace.

```bash
curl -s -w "\nHTTP %{http_code}\n" http://localhost:3333/workspaces/<workspaceId>/tasks \
  -H "Authorization: Bearer <accessToken de outro usuário>"
```

```json
{"error":"Você não é membro deste workspace."}
HTTP 403
```

Outro caso verificado: MEMBER tentando excluir uma tarefa (`DELETE /workspaces/:workspaceId/tasks/:taskId`) recebe `{"error":"Permissão insuficiente."}` com HTTP 403.

## Como rodar

### Pré-requisitos

- Node.js 20.19+, 22.12+ ou 24+. É o mínimo exigido pelo Prisma 7 e pelo Vite 8.
- PostgreSQL em execução (testado com a versão 16).
- Docker, somente para a suíte de testes.

### Back-end (na raiz do repositório)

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

> **Atenção:** o seed apaga todos os workspaces, tarefas, membros e refresh tokens do banco apontado por `DATABASE_URL`, antes de recriar os usuários de demonstração. Use um banco de desenvolvimento.

### Front-end

```bash
cd task-manager-web
cp .env.example .env
npm install
npm run dev
```

Acesse `http://localhost:5173`. O front precisa da API rodando. A variável `VITE_API_URL` aponta para a API.

## Configuração

Variáveis dos dois `.env.example`.

| Variável | Arquivo | Descrição | Valor no `.env.example` |
|---|---|---|---|
| `DATABASE_URL` | `.env` (raiz) | Conexão do Prisma com o PostgreSQL. Usada pela API, pelas migrations e pelo seed | `postgresql://usuario:senha@localhost:5432/orkest` |
| `JWT_SECRET` | `.env` (raiz) | Segredo que assina o access token (HS256). Trocar o valor de exemplo | `sua_senha` |
| `JWT_REFRESH_SECRET` | `.env` (raiz) | Segredo que assina o refresh token. Usar um valor diferente do `JWT_SECRET` | `sua_outra_senha` |
| `PORT` | `.env` (raiz) | Porta HTTP da API. Sem a variável, a API usa `3333` | `3333` |
| `VITE_API_URL` | `task-manager-web/.env` | URL base da API usada pelo Axios | `http://localhost:3333` |

O `.env.test`, versionado, contém só valores de teste. Ele é usado pela suíte e não precisa ser alterado.

## Testes

### Como executar

Pré-requisito: Docker. O banco de teste sobe em `localhost:5433`, para não colidir com o Postgres de desenvolvimento.

```bash
npm run test:db:up   # sobe o Postgres 16 de teste (docker-compose.test.yml)
npm test             # aplica as migrations e roda os testes em série (jest --runInBand)
npm run test:db:down # derruba o banco de teste e descarta os dados
```

A suíte usa Jest, ts-jest e Supertest. Ela importa o app exportado por [src/app.ts](src/app.ts), sem abrir servidor, e roda contra o PostgreSQL real. Antes de cada teste, as tabelas são limpas com `TRUNCATE ... CASCADE`. A suíte se recusa a rodar se o nome do banco não terminar em `_test`.

### Contagem por arquivo

Contagem por arquivo no relatório JSON do Jest (`npx jest --runInBand --json`).

| Arquivo | Testes | Cobre |
|---------|--------|-------|
| [tests/auth.test.ts](tests/auth.test.ts) | 16 | Registro (400 com campos faltando, 409, sem `passwordHash`), login (401 com senha errada e e-mail inexistente), `/auth/me` sem e com token inválido, rotação do refresh token, logout invalidando o refresh token |
| [tests/workspaces.test.ts](tests/workspaces.test.ts) | 12 | Criador vira ADMIN, listagem só com workspaces do usuário, 403 para não membro, PUT e DELETE por MEMBER (403) e por ADMIN, DELETE em cascata de tarefas e membros |
| [tests/members.test.ts](tests/members.test.ts) | 15 | Só ADMIN convida, altera role ou remove; 404 para e-mail inexistente; 409 para membro repetido; dono protegido (403); `memberId` de outro workspace (404); remover membro desatribui as tarefas dele só no workspace |
| [tests/tasks.test.ts](tests/tasks.test.ts) | 19 | Criação (400 sem título, com responsável que não é membro ou com `assigneeId` vazio), filtros `status` e `assigneeId`, 404 para tarefa de outro workspace, MEMBER só edita as próprias tarefas e pode reatribuí-las, só ADMIN exclui, 403 para não membro em todas as rotas, e 3 testes de regressão |
| **Total** | **62** | |

### Resultado da última execução

Medido em 27/11/2026, com Node 24.13.1 e PostgreSQL 16.15, no banco `orkest_test` em `localhost:5433`.

| Comando | Resultado |
|---------|-----------|
| `npm test` | 62 testes em 4 arquivos, 62 passando, 0 falhas, 20,9 s |

O CI roda a suíte com Node 20 e 22. Esta execução local usou só o Node 24.13.1.

### Bugs encontrados pelos testes

Quatro bugs foram encontrados pelos testes de integração e corrigidos. O estado anterior foi confirmado no diff do commit `ec6207a`, em [src/controllers/task.controller.ts](src/controllers/task.controller.ts).

1. **`PATCH /tasks/:taskId` aceitava `assigneeId` de quem não é membro do workspace.** Agora retorna 400, com a mesma validação da criação ([decisão 5](#5-validação-de-assigneeid-compartilhada-entre-criação-e-edição)). Teste: `PATCH com assigneeId de quem não é membro retorna 400 e não altera a tarefa`.
2. **`POST /tasks` com `assigneeId: ""` respondia 500.** A checagem antiga era `if (assigneeId)`, que deixa passar a string vazia. Agora retorna 400. Teste: `retorna 400 quando assigneeId é string vazia`.
3. **Remover um membro deixava as tarefas dele apontando para um usuário fora do workspace.** Agora a remoção e a desatribuição rodam na mesma transação ([decisão 3](#3-remoção-de-membro-e-desatribuição-na-mesma-transação)). Teste: `a tarefa continua existindo com assigneeId null; outros workspaces não são afetados`.
4. **Status inválido no `PATCH` de tarefa, ou no filtro `?status=`, causava 500.** Agora retorna 400, com a lista de valores aceitos. Testes: `PATCH com status inválido retorna 400` e `GET com ?status= inválido retorna 400`.

Uma limpeza que não foi achada por teste: `prisma/client.ts` na raiz era uma cópia não usada de `src/prisma/client.ts` e foi removida.

## CI

O workflow [.github/workflows/tests.yml](.github/workflows/tests.yml) se chama `Tests`. Roda em todo `push` e em todo `pull_request`.

Há um único job, `Testes de integração (Node ${{ matrix.node-version }})`, com matriz `[20, 22]` e `fail-fast: false`. Os passos são:

1. `actions/checkout@v4`.
2. `actions/setup-node@v4`, com a versão da matriz e cache do npm.
3. `npm ci`.
4. `npx prisma generate`.
5. `npx prisma migrate deploy`, no banco de teste.
6. `npm test`, com `DATABASE_URL` apontando para o serviço do job.

O job usa um serviço `postgres:16` com o banco `orkest_test`, exposto na porta `5433` do host, e um healthcheck com `pg_isready`. O CI não tem job de lint, de build do front, de testes do front nem de deploy.

## Próximos passos

Estas ainda não foram feitas:

- Fila de refresh no interceptor do Axios, para que requisições concorrentes com token expirado não derrubem a sessão.
- Seletor de responsável no diálogo de nova tarefa e tela de membros no front.
- Exibir os erros das mutações e esconder as ações que o usuário não pode executar.
- Limite de tentativas no login.
- Paginação na listagem de tarefas.
- Validação de entrada com schema, retornando 400 para tipos errados.
- Testes do front-end.
- Tokens fora do `localStorage`, por exemplo em cookie httpOnly.
- Deploy da API e do front.
