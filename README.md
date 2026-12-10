# Orkest

[![Tests](https://github.com/PedroHTLemos/task-manager-api/actions/workflows/tests.yml/badge.svg)](https://github.com/PedroHTLemos/task-manager-api/actions/workflows/tests.yml)

Gerenciador de tarefas por equipe. Organiza o trabalho em workspaces, com papéis de ADMIN e MEMBER, e um quadro Kanban para acompanhar as tarefas. Feito para times pequenos que precisam controlar quem pode criar, editar e excluir tarefas.

**Demo:** https://orkest-demo.vercel.app · **API:** https://orkest-api.vercel.app

Na tela de login da demo, clique em **Preencher como ADMIN** ou **Preencher como MEMBER** e depois em **Entrar**. A senha é `demo1234`. Os dados são reiniciados todos os dias às 03:00 (horário de Brasília).

![Kanban do Orkest](docs/prints/02-kanban.png)

> Projetos complementares: [API de Pedidos e Estoque](https://github.com/PedroHTLemos/api-pedidos-estoque-spring) e [AsyncTask Hub](https://github.com/PedroHTLemos/async-task-hub).

## Destaques

- **Demo pública em produção.** Front e API na Vercel, banco no Neon, com reset diário dos dados. Os botões da tela de login preenchem as contas de ADMIN e MEMBER ([Demonstração](#demonstração)).
- **118 testes da API**, a maior parte de integração contra PostgreSQL 16 real, sem mock do Prisma, e **41 testes do front** com Vitest e Testing Library. Os dois rodam no CI em Node 20 e 22 ([Testes](#testes)).
- **5 bugs reais encontrados pelos testes e corrigidos** ([Bugs encontrados pelos testes](#bugs-encontrados-pelos-testes)).
- **Permissão por workspace e rotação de refresh token.** Quem não é membro recebe 403, e cada refresh invalida o token usado ([decisão 1](#1-rotação-de-refresh-token), [decisão 2](#2-pertencimento-ao-workspace-no-middleware)).
- **API preparada para ficar pública.** CORS por lista de origens, validação zod no registro, na criação e renomeação de workspace, no convite e na troca de role de membro, e nas tarefas, rate limit no login, cadastro fechado por variável e erros sem stack trace ([decisões 9 a 13](#9-cors-por-lista-de-origens-sem-credentials)).
- **Reset da demo com trava.** O seed só roda em banco cujo nome termina em `_demo` ([decisão 15](#15-reset-diário-com-trava-no-nome-do-banco)).

## Stack

Versões lidas dos `package-lock.json` instalados.

| Categoria | Tecnologia e versão |
|---|---|
| Back-end: linguagem | TypeScript 6.0.3 |
| Back-end: framework HTTP | Express 5.2.1 |
| Back-end: ORM | Prisma 7.10.1 (CLI e `@prisma/client`), `@prisma/adapter-pg` 7.10.1 e `pg` 8.20.0 |
| Back-end: banco de dados | PostgreSQL 16 (Neon em produção, Docker nos testes) |
| Back-end: autenticação | jsonwebtoken 9.0.3 (JWT) e bcryptjs 3.0.3 |
| Back-end: validação | zod 4.6.7 |
| Back-end: segurança | express-rate-limit 8.7.5 e cors 2.8.6 |
| Back-end: execução | tsx 4.21.0 (`npm run dev`) e ts-node 10.9.2 (`npm start`) |
| Back-end: testes | Jest 30.5.2, ts-jest 29.4.15 e Supertest 7.3.2 |
| Front-end: linguagem | TypeScript 6.0.3 |
| Front-end: biblioteca de interface | React 19.2.5 |
| Front-end: build | Vite 8.4.2 |
| Front-end: estilo | Tailwind CSS 4.2.3 |
| Front-end: dados e cache | TanStack Query 5.99.0 |
| Front-end: HTTP | Axios 1.22.0 |
| Front-end: rotas | React Router DOM 7.18.7 |
| Front-end: drag and drop | @hello-pangea/dnd 18.0.1 |
| Front-end: lint | ESLint 9.39.4 |
| Front-end: testes | Vitest 4.1.12, jsdom 27.4.0, MSW 2.15.0, Testing Library (React 16.3.3, user-event 14.6.14, jest-dom 6.9.1, dom 10.4.2) |
| Hospedagem | Vercel (API e front, em dois projetos), Neon (PostgreSQL) e GitHub Actions (CI e reset diário) |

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
  - [Exemplos reais de API](#exemplos-reais-de-api)
- [Como rodar](#como-rodar)
- [Configuração](#configuração)
- [Deploy](#deploy)
- [Testes](#testes)
  - [Como executar](#como-executar)
  - [Contagem por arquivo](#contagem-por-arquivo)
  - [Resultado da última execução](#resultado-da-última-execução)
  - [Bugs encontrados pelos testes](#bugs-encontrados-pelos-testes)
- [CI](#ci)
- [Próximos passos](#próximos-passos)
- [Licença](#licença)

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

As rotas `/auth/register`, `/auth/login`, `/auth/refresh` e `/auth/logout` não passam pelo middleware de autenticação. `/auth/login` e `/auth/register` passam pelo limite de tentativas ([decisão 11](#11-rate-limit-e-confiança-no-proxy)). As rotas de `/workspaces/:workspaceId` passam por `requireMember` ou `requireRole`, que consulta a tabela `members` a cada requisição.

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
    Note over R: interceptor marca _retry, se já há renovação em andamento espera por ela, senão lê o refreshToken do localStorage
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
│   ├── app.ts                     App Express: CORS, limite de corpo, rotas e handlers de erro (exportado para os testes e para a Vercel)
│   ├── server.ts                  Sobe o app na porta PORT (usado em desenvolvimento e em `npm start`)
│   ├── config/settings.ts         Lê CORS_ORIGINS, REGISTRATION_ENABLED e TRUST_PROXY do ambiente
│   ├── controllers/               Lógica de cada rota
│   ├── middlewares/               Auth (authenticate), controle de role (requireRole, requireMember), rate limit e handlers de erro
│   ├── routes/                    Definição das rotas
│   ├── services/                  Geração e validação de tokens
│   ├── validation/                Schemas zod: auth, workspace, membros e tarefas
│   ├── prisma/                    Cliente Prisma (pool pg, máximo de 5 conexões)
│   └── types/                     Tipos das variáveis de ambiente
├── prisma/
│   ├── schema.prisma              Modelos do banco
│   ├── migrations/                Histórico de migrations
│   └── seed.ts                    Dados de demonstração (apaga as contas da demo antes de recriá-las)
├── scripts/
│   └── check-demo-db.mjs          Trava do reset: recusa qualquer banco cujo nome não termine em _demo
├── tests/                         Testes da API (Jest + Supertest, a maior parte com PostgreSQL real)
│   ├── setup/                     Migrations, variáveis de teste e limpeza das tabelas
│   └── helpers/                   Criação de usuários, workspaces e tarefas
├── docs/prints/                   Capturas usadas neste README
├── docker-compose.test.yml        Postgres 16 da suíte de testes
├── prisma.config.ts               URL do CLI do Prisma (DIRECT_URL, com fallback para DATABASE_URL)
├── .vercelignore                  Arquivos que não sobem no build da API
├── .github/workflows/tests.yml    CI: testes da API e do front
├── .github/workflows/reset-demo.yml Reset diário da demo
└── task-manager-web/              Frontend
    ├── vercel.json                Reescreve todas as rotas para index.html (React Router)
    └── src/
        ├── api/                   Configuração do axios (fila de refresh) e helper de erro
        ├── components/            Cartões, colunas, diálogo de nova tarefa e estados de carregamento e vazio
        ├── config/                Variáveis do front (env.ts) e contas da demo (demo.ts)
        ├── contexts/              AuthContext
        ├── hooks/                 useTasks, useWorkspaces
        ├── pages/                 Login, Register, Dashboard
        ├── routes/                PrivateRoute
        ├── test/                  Setup dos testes do front, fixtures e servidor MSW
        └── utils/                 Cálculo da atualização do drag and drop
```

## Funcionalidades

**Autenticação**
- Autenticação com JWT (access token de 15 min + refresh token de 7 dias, com rotação a cada renovação)
- Registro e login com hash de senha via bcrypt
- Senha com no mínimo 6 caracteres no cadastro
- Login e cadastro com limite de tentativas com erro: 10 em 15 min por instância, configurável ([decisão 11](#11-rate-limit-e-confiança-no-proxy))
- Cadastro pode ser fechado por variável. Na demo ele está fechado ([decisão 13](#13-cadastro-fechado-por-variável))

**Workspaces e membros**
- Criação de workspaces, na interface e na API, e adição de membros por email (o usuário precisa já estar cadastrado; a adição de membros existe só na API)
- Controle de permissões por role (ADMIN / MEMBER)
- O convite aceita o role `ADMIN` ou `MEMBER` e, se omitido, adiciona como `MEMBER`

**Tarefas**
- Board Kanban com drag and drop entre colunas. Soltar uma tarefa em outra coluna envia um `PATCH` com o novo status
- CRUD de tarefas com atribuição de responsáveis (pela API; o formulário de nova tarefa não tem campo de responsável)
- API de tarefas com filtros por status e responsável (`?status=` e `?assigneeId=`)
- Botão de exclusão visível só para ADMIN. O role vem de `GET /workspaces/:workspaceId`
- Erros das ações de tarefa (criar, mover, excluir) aparecem em uma faixa na tela

**Front-end**
- Telas de login, cadastro e painel (Dashboard)
- Modo demo (`VITE_DEMO_MODE=true`): botões que preenchem as contas de ADMIN e MEMBER, e um aviso de que os dados são reiniciados
- Estado vazio e skeleton loading na interface

## Endpoints

Todas as rotas, exceto `/auth/register`, `/auth/login`, `/auth/refresh` e `/auth/logout`, exigem o header `Authorization: Bearer <accessToken>`.

**Autenticação**

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/auth/register` | Cadastro de usuário; retorna usuário e tokens. Responde 403 quando `REGISTRATION_ENABLED=false` |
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
| POST | `/workspaces/:workspaceId/members` | Adiciona um usuário já cadastrado pelo email, com role `MEMBER` (padrão) ou `ADMIN` | ADMIN |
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

**Erros**

Todas as respostas de erro são JSON, no formato `{ "error": "mensagem" }`. Nenhuma inclui stack trace.

| Código | Quando |
|--------|--------|
| 400 | Campo obrigatório ausente ou de tipo errado, JSON malformado, status ou role fora da lista aceita, responsável que não é membro do workspace |
| 403 | Sem permissão para a ação, não membro do workspace, ou cadastro desativado (`REGISTRATION_ENABLED=false`) |
| 404 | Rota inexistente, ou recurso que não existe no workspace informado |
| 413 | Corpo da requisição acima de 10 kB |
| 429 | Mais de 10 tentativas com erro em login ou cadastro, dentro de 15 min, por instância |
| 500 | Erro inesperado. A resposta é genérica e o erro é registrado no servidor |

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
- **Como foi verificado:** `gera novos tokens e invalida o refresh token antigo (rotação)`, `dois refresh seguidos geram refresh tokens diferentes` e `invalida o refresh token informado`, em [tests/auth.test.ts](tests/auth.test.ts). Requisições concorrentes com o mesmo refresh token são tratadas na [decisão 6](#6-fila-de-refresh-no-interceptor-do-axios).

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
  - [tests/setup/load-test-env.js](tests/setup/load-test-env.js) carrega [.env.test](.env.test) e recusa o banco cujo nome não termina em `_test`. A suíte faz `TRUNCATE` nas tabelas, então rodar contra o banco de desenvolvimento apagaria dados. O mesmo carregador faz `DIRECT_URL` igual a `DATABASE_URL`, para que o CLI do Prisma nunca migre outro banco.
  - [tests/setup/after-env.ts](tests/setup/after-env.ts) executa `TRUNCATE ... RESTART IDENTITY CASCADE` em `users`, `workspaces`, `members`, `tasks` e `refresh_tokens` antes de cada teste.
  - `npm test` roda com `--runInBand`, porque os arquivos compartilham o mesmo banco.
  - [docker-compose.test.yml](docker-compose.test.yml) usa `tmpfs`, então os dados somem ao derrubar o container.
- **Como foi verificado:** a guarda foi testada em uma cópia descartável do projeto, com `.env.test` apontando para um banco chamado `orkest_dev_guarda`, que não termina em `_test`. O `npm test` parou na `globalSetup` com a mensagem `Recusado: DATABASE_URL aponta para "orkest_dev_guarda". A suíte só roda em bancos cujo nome termina com "_test".`. Com o banco de teste, a suíte passa (ver [Testes](#testes)).

### 5. Validação de assigneeId compartilhada entre criação e edição

- **Problema:** antes da correção, só a criação validava o responsável. A criação ignorava `assigneeId: ""` (a checagem era `if (assigneeId)`) e respondia 500. A edição não validava o responsável, então aceitava um usuário que não é membro do workspace.
- **Decisão:** `findAssigneeError(workspaceId, assigneeId)`, em [src/controllers/task.controller.ts](src/controllers/task.controller.ts), é chamada pela criação e pela edição. `null` ou `undefined` significa sem responsável e é aceito. Qualquer outro valor precisa ter um registro em `members` no workspace. Se não tiver, a função devolve `"Responsável não é membro deste workspace."`, com 400. String vazia não é membro, então também recebe 400.
- **Como foi verificado:** `retorna 400 quando assigneeId é string vazia` e `retorna 400 quando o responsável não é membro do workspace` (criação), e `PATCH com assigneeId de quem não é membro retorna 400 e não altera a tarefa` (edição), em [tests/tasks.test.ts](tests/tasks.test.ts).

### 6. Fila de refresh no interceptor do Axios

- **Problema:** o `AuthProvider` chama `/auth/me` e o dashboard chama `/workspaces` ao mesmo tempo. Com o access token expirado, as duas requisições recebem 401 e, sem coordenação, as duas enviam `POST /auth/refresh` com o mesmo refresh token. A primeira renova a sessão e a segunda recebe 401. O interceptor limpava o `localStorage` e mandava o usuário para `/login`.
- **Decisão:** `renewSession()`, em [task-manager-web/src/api/axios.ts](task-manager-web/src/api/axios.ts), guarda a Promise da renovação em andamento. Respostas 401 que chegam nesse intervalo esperam a mesma Promise. Quando ela resolve, os tokens novos já estão no `localStorage` e a requisição é repetida com o access token novo. Se a requisição saiu com um token que já foi substituído, ela é repetida com o token atual, sem novo refresh.
- **Como foi verificado:** em [task-manager-web/src/api/axios.test.ts](task-manager-web/src/api/axios.test.ts): `duas requisições simultâneas com 401 geram um único refresh e as duas terminam com o token novo` e `requisição que saiu com um token já substituído é repetida com o token atual, sem novo refresh`. O teste de `401 em /auth/login` do mesmo arquivo cobre o bug descrito em [Bugs encontrados pelos testes](#bugs-encontrados-pelos-testes).

### 7. Exclusão só para ADMIN e erros visíveis

- **Problema:** o botão × de exclusão aparecia para todos os usuários, inclusive MEMBER. A API respondia 403, mas a interface não mostrava nada, porque as mutações de tarefa não tinham `onError`.
- **Decisão:** o role vem de `GET /workspaces/:workspaceId`, que já devolve os membros com o role. `Dashboard.tsx` passa `onDelete` para o quadro só quando o usuário é ADMIN. Sem a prop, o cartão não renderiza o ×. Os hooks `useCreateTask`, `useUpdateTask` e `useDeleteTask` recebem um callback e o chamam no `onError` com a mensagem da API, extraída por `getErrorMessage` em [task-manager-web/src/api/errors.ts](task-manager-web/src/api/errors.ts). A mensagem aparece em uma faixa fixa no canto da tela, que pode ser fechada. Na edição, o `onError` também recarrega o quadro.
- **Como foi verificado:** em [task-manager-web/src/pages/Dashboard.test.tsx](task-manager-web/src/pages/Dashboard.test.tsx): `ADMIN vê o botão × de exclusão em cada cartão`, `MEMBER não vê nenhum botão × no quadro` e `mostra o texto de erro da API e a faixa pode ser fechada`. Em [task-manager-web/src/hooks/useTasks.test.tsx](task-manager-web/src/hooks/useTasks.test.tsx): `a edição com 403 envia a mensagem da API ao onError e recarrega o quadro`. A faixa aparece também nas capturas da [Demonstração](#demonstração).

### 8. Validação do corpo de tarefas com zod

- **Problema:** o `POST` e o `PATCH` de tarefa passavam o corpo direto para o Prisma. Um tipo errado, como `{"title": 123}`, chegava ao banco e respondia 500. Esse comportamento foi reproduzido antes da mudança.
- **Decisão:** [src/validation/task.schema.ts](src/validation/task.schema.ts) define `createTaskBody` e `updateTaskBody` com zod 4. O controller usa `safeParse` e responde 400 com a mensagem do primeiro erro. Ausência de campo e tipo errado têm mensagens diferentes. Na edição, a validação roda depois da checagem de membro e de role, como antes. Uma mudança de comportamento: `status: ""` era ignorado e agora responde 400.
- **Como foi verificado:** `retorna 400 quando title não é texto`, `PATCH com status de tipo errado retorna 400 e não altera a tarefa` e `PATCH com assigneeId de tipo errado retorna 400 e não altera a tarefa`, em [tests/tasks.test.ts](tests/tasks.test.ts). Os testes já existentes de título ausente e de status inválido continuam passando.

### 9. CORS por lista de origens, sem credentials

- **Problema:** a API ficou pública na Vercel. Sem restrição, qualquer site poderia chamá-la a partir de um navegador.
- **Decisão:** `cors({ origin: parseCorsOrigins(CORS_ORIGINS) })`, em [src/app.ts](src/app.ts). A variável é uma lista de origens exatas separadas por vírgula. Sem ela, valem as origens de desenvolvimento (`localhost:5173` e `localhost:5174`). A resposta não libera `credentials`, porque os tokens vão no header `Authorization` e não em cookie.
- **Alternativa descartada:** a regra anterior, que aceitava qualquer subdomínio `*.vercel.app`. Com ela, qualquer projeto na Vercel poderia chamar a API.
- **Como foi verificado:** em [tests/cors.test.ts](tests/cors.test.ts): `origem permitida recebe Access-Control-Allow-Origin`, `origem não listada não recebe Access-Control-Allow-Origin, mesmo sendo *.vercel.app`, `a resposta não libera credenciais, porque os tokens vão no header Authorization`, `sem a variável usa as origens de desenvolvimento` e `lê a lista separada por vírgula, sem espaços nas pontas`.

### 10. Validação zod nas rotas restantes

- **Problema:** o registro, a criação de workspace e o convite de membro passavam o corpo direto para o banco. Um tipo errado, como `{"name": 123}`, respondia 500. A renomeação de workspace só checava se `name` existia, e a troca de role tinha uma checagem manual fora do padrão.
- **Decisão:** a renomeação de workspace (`PUT`) usa o mesmo schema da criação, e a troca de role (`PATCH`) usa `z.enum(['ADMIN', 'MEMBER'])`, com a mesma mensagem de antes. Schemas em [src/validation/auth.schema.ts](src/validation/auth.schema.ts), [src/validation/workspace.schema.ts](src/validation/workspace.schema.ts) e [src/validation/member.schema.ts](src/validation/member.schema.ts), com o helper `requiredText` de [src/validation/common.ts](src/validation/common.ts). Campo ausente e campo de tipo errado têm mensagens diferentes, no mesmo formato das tarefas (400 com a primeira mensagem). A senha do cadastro tem no mínimo 6 caracteres. O role do convite é `z.enum(['ADMIN', 'MEMBER']).optional()`, e a validação roda antes da busca no banco.
- **Como foi verificado:** em [tests/validation.test.ts](tests/validation.test.ts): `senha com menos de 6 caracteres retorna 400 com mensagem própria`, `name de tipo errado retorna 400 (antes respondia 500)`, `email de tipo errado retorna 400 (antes respondia 500)`, `campo ausente retorna 400 com mensagem de ausência`, `a validação roda antes da busca no banco e não cria membro`, `role inválido retorna 400 com a lista de valores aceitos`, `nome ausente retorna 400 e o nome não muda` e `nome de tipo errado retorna 400 e o nome não muda` (renomeação), e `role ausente`, `role de tipo errado` e `role fora da lista` retornam 400 e não mudam o role (troca de role), e `role ausente cria o membro como MEMBER, como antes`.

### 11. Rate limit e confiança no proxy

- **Problema:** sem limite, `/auth/login` aceitava tentativas de senha sem freio. Atrás do proxy da Vercel, o IP visto pela API seria sempre o do proxy, então um limite por IP bloquearia todo mundo ou não bloquearia ninguém.
- **Decisão:** `express-rate-limit` em `/auth/login` e `/auth/register`, em [src/middlewares/rateLimit.middleware.ts](src/middlewares/rateLimit.middleware.ts). A janela é de 15 min e o limite é de 10 tentativas, configuráveis por `AUTH_RATE_LIMIT_WINDOW_MS` e `AUTH_RATE_LIMIT_MAX`. Com `skipSuccessfulRequests: true`, só respostas com erro contam, então um login válido não gasta o limite. O IP do cliente só é lido do `X-Forwarded-For` quando `TRUST_PROXY` é um inteiro positivo, que indica quantos proxies estão na frente da API. Sem a variável, vale `false` e o header é ignorado. Na Vercel, o valor é `1`. Um valor inválido também vira `false`. O contador fica em memória, por instância, e não há store compartilhado: essa é uma limitação aceita e registrada em [Limitações conhecidas](#limitações-conhecidas).
- **Como foi verificado:** em [tests/rateLimit.test.ts](tests/rateLimit.test.ts): `na terceira tentativa de login dentro da janela responde 429`, `o cadastro compartilha o mesmo limite do login`, `o limite não bloqueia as rotas que não são de login ou cadastro` e `logins com sucesso não contam: três seguidos passam, e depois as falhas chegam a 429`. Em [tests/settings.test.ts](tests/settings.test.ts), `parseTrustProxy`: sem a variável, `"1"`, outro inteiro positivo, `"false"` e valor inválido.

### 12. Handler de erro central e limite de corpo

- **Problema:** erros do próprio Express saíam sem o formato da API. Corpo malformado e corpo grande não tinham resposta própria, e um erro inesperado podia expor detalhes internos.
- **Decisão:** `express.json({ limit: '10kb' })` em [src/app.ts](src/app.ts), e o handler central em [src/middlewares/error.middleware.ts](src/middlewares/error.middleware.ts). JSON malformado responde 400, corpo acima do limite responde 413, rota inexistente responde 404 em JSON e qualquer outro erro responde 500 genérico, registrado no servidor e sem stack na resposta. `app.disable('x-powered-by')` remove o cabeçalho que anunciaria o Express.
- **Como foi verificado:** em [tests/errors.test.ts](tests/errors.test.ts): `corpo acima do limite de 10kb retorna 413`, `JSON malformado retorna 400 em JSON, sem stack trace`, `rota inexistente retorna 404 em JSON`, `erro inesperado vira 500 genérico, sem stack, e é logado no servidor` e `erro async rejeitado chega ao handler central como 500`. Em [tests/headers.test.ts](tests/headers.test.ts): `não envia X-Powered-By, para não anunciar a stack` e a versão para respostas de erro.

### 13. Cadastro fechado por variável

- **Problema:** a demo pública não pode aceitar cadastros de qualquer pessoa. Esconder o formulário só no front não bastaria, porque a API continuaria aceitando `POST /auth/register`.
- **Decisão:** com `REGISTRATION_ENABLED=false`, a API responde 403 em `POST /auth/register` e não cria usuário. Só o valor `false` desliga o cadastro; sem a variável, ele fica ligado. No front, `VITE_REGISTRATION_ENABLED=false` esconde o link "Cadastre-se" e faz a rota `/register` redirecionar para `/login`.
- **Como foi verificado:** em [tests/registration.test.ts](tests/registration.test.ts): `com REGISTRATION_ENABLED=false, POST /auth/register responde 403 com mensagem clara`, `com REGISTRATION_ENABLED=false, nenhum usuário é criado`, `sem a variável, o cadastro fica ligado` e `com REGISTRATION_ENABLED=true, o cadastro funciona`. No front, em [task-manager-web/src/pages/Login.demo.test.tsx](task-manager-web/src/pages/Login.demo.test.tsx) (`esconde o link Cadastre-se`) e [task-manager-web/src/App.test.tsx](task-manager-web/src/App.test.tsx) (`com VITE_REGISTRATION_ENABLED=false, /register redireciona para /login`).

### 14. Conexões pooled e direta no Neon

- **Problema:** o Neon oferece uma URL com pooler para as conexões do runtime e uma conexão direta. O CLI do Prisma (migrate e seed) é feito para a conexão direta. Além disso, o CLI recusa a URL com `channel_binding=require` quando o servidor não usa channel binding, enquanto o `pg` ignora esse parâmetro.
- **Decisão:**
  - `DATABASE_URL` com a URL pooled (host com `-pooler`) é usada pela API em runtime, pelo pool de `pg` em [src/prisma/client.ts](src/prisma/client.ts), com máximo de 5 conexões.
  - `DIRECT_URL` é usada pelo CLI. [prisma.config.ts](prisma.config.ts) usa `DIRECT_URL ?? DATABASE_URL`, e o seed usa a mesma regra.
  - As duas URLs do Neon vão sem `channel_binding=require`, para que o CLI funcione.
  - As migrations rodam à mão, fora do build (ver [Deploy](#deploy)).
- **Alternativa descartada:** `@prisma/adapter-neon`, reservado como plano B. Não foi necessário, porque o `@prisma/adapter-pg` funciona com o pooler em produção.
- **Como foi verificado:** num PostgreSQL 16 local, sem channel binding, o `pg` aceitou a URL com `channel_binding=require` e ignorou o parâmetro. O CLI do Prisma recusou a mesma URL com `server did not use channel binding`. A suíte usa `DIRECT_URL` igual a `DATABASE_URL` (ver [decisão 4](#4-testes-de-integração-com-postgres-real)). As respostas de [Exemplos reais de API](#exemplos-reais-de-api) vêm da API de produção, que lê o banco pela URL pooled.

### 15. Reset diário com trava no nome do banco

- **Problema:** o seed apaga dados antes de recriá-los. Um segredo apontando para o banco errado faria o reset apagar dados de outro banco.
- **Decisão:** [scripts/check-demo-db.mjs](scripts/check-demo-db.mjs) roda antes de qualquer uso da URL no workflow [reset-demo.yml](.github/workflows/reset-demo.yml). Ela exige o protocolo `postgresql` ou `postgres` e um nome de banco que termine em `_demo`, e nunca imprime a URL. O workflow roda todo dia às 06:00 UTC (03:00 em Brasília) e pode ser disparado à mão. Ele tem `permissions: contents: read`, e um `concurrency` com o grupo `reset-demo` que não cancela uma execução em andamento. A lista de limpeza do seed inclui também os emails antigos (`@taskmanager.com`), porque a demo usava esse domínio antes da troca para `@orkest.com.br`. Sem isso, o reset deixaria essas contas antigas ativas.
- **Como foi verificado:** em [tests/demo-guard.test.ts](tests/demo-guard.test.ts): `aceita um banco cujo nome termina em _demo`, `recusa quando a variável não existe`, `recusa uma URL que não é válida`, `recusa outro protocolo, mesmo com nome _demo` e `a mensagem de recusa não mostra a senha`. Além dos testes, o seed foi rodado duas vezes seguidas em um PostgreSQL 16 local, depois de usuários da versão anterior terem sido criados. Restaram só as três contas `@orkest.com.br`.

## Limitações conhecidas

- **Tokens no `localStorage`.** `accessToken` e `refreshToken` ficam no `localStorage` ([task-manager-web/src/api/axios.ts](task-manager-web/src/api/axios.ts) e [task-manager-web/src/contexts/AuthContext.tsx](task-manager-web/src/contexts/AuthContext.tsx)). Qualquer script que rode na página pode lê-los.
- **Logout não revoga o access token.** `POST /auth/logout` apaga só o refresh token. O access token continua válido até expirar, em até 15 min.
- **Rate limit em memória, por instância.** O contador de tentativas não é compartilhado entre instâncias da Vercel. Com várias instâncias ativas, o limite efetivo é maior que 10 por 15 min.
- **Cold start do Neon.** No plano gratuito, o banco entra em suspensão sem uso. A primeira requisição depois de um período parado demora mais.
- **Reset da demo depende do GitHub.** O GitHub desativa workflows agendados em repositório público depois de 60 dias sem atividade. Enquanto o repositório tiver commits, o reset roda normalmente.
- **Credenciais da demo são públicas, de propósito.** A senha `demo1234` aparece neste README e na tela de login. A demo não guarda dados reais.
- **Listagem de tarefas sem paginação.** `GET /workspaces/:workspaceId/tasks` devolve todas as tarefas do workspace.
- **Front sem seletor de responsável e sem tela de membros.** A atribuição de responsável e a adição de membros existem só na API.
- **Convite sem email.** Só é possível adicionar um usuário já cadastrado. `POST /workspaces/:workspaceId/members` responde 404 para e-mail inexistente. Não há envio de email no código.
- **Sem docker-compose da aplicação.** [docker-compose.test.yml](docker-compose.test.yml) sobe só o Postgres da suíte de testes. Para rodar a API e o front localmente, use Node com um PostgreSQL local.

## Demonstração

Capturas feitas em 1440x900, contra a demo em https://orkest-demo.vercel.app, com dados do seed. Como o reset é diário, o quadro pode estar diferente quando você abrir a demo.

**Login.** Os botões da demo preenchem a conta, sem fazer login. O aviso avisa que os dados são reiniciados.

![Login](docs/prints/01-login.png)

**Kanban (ADMIN).** Visão da Conta Demo, ADMIN do workspace "Projeto Portfólio". O × de exclusão aparece ao passar o cursor sobre o cartão.

![Kanban como ADMIN](docs/prints/02-kanban.png)

**Nova tarefa.** O diálogo tem título e descrição. Não tem campo de responsável.

![Nova tarefa](docs/prints/03-nova-tarefa.png)

**MEMBER.** Ana Silva, com role MEMBER, no mesmo quadro. Não há botão de exclusão, porque só ADMIN o vê.

![Kanban como MEMBER](docs/prints/04-member-kanban.png)

**Faixa de erro.** Ana tentou mover uma tarefa de outro responsável. A API recusou, e a faixa mostra a mensagem. O cartão continua na coluna original.

![Faixa de erro como MEMBER](docs/prints/05-member-erro.png)

### Exemplos reais de API

Respostas capturadas contra a API de produção, em https://orkest-api.vercel.app. Os tokens estão abreviados.

**Login de ADMIN (`POST /auth/login`, 200)**

```bash
curl -s -X POST https://orkest-api.vercel.app/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@orkest.com.br","password":"demo1234"}'
```

```json
{
  "user": { "id": "579cf03e-9cf7-49b4-a8fb-25721508ca4d", "name": "Conta Demo", "email": "demo@orkest.com.br" },
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Criação de tarefa (`POST /workspaces/:workspaceId/tasks`, 201)**

```bash
curl -s -X POST https://orkest-api.vercel.app/workspaces/<workspaceId>/tasks \
  -H "Authorization: Bearer <accessToken>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Captura de README","description":"Tarefa temporária","assigneeId":null}'
```

```json
{
  "id": "6e6fb7b8-4d87-49e7-af19-deeb3d74316e",
  "title": "Captura de README",
  "description": "Tarefa temporária",
  "status": "TODO",
  "workspaceId": "1c007cf5-920b-4dae-8302-e9dcd1a3c5ad",
  "assigneeId": null,
  "creatorId": "579cf03e-9cf7-49b4-a8fb-25721508ca4d",
  "createdAt": "2026-12-10T00:03:13.696Z",
  "updatedAt": "2026-12-10T00:03:13.696Z",
  "assignee": null,
  "creator": { "id": "579cf03e-9cf7-49b4-a8fb-25721508ca4d", "name": "Conta Demo", "email": "demo@orkest.com.br" }
}
```

A tarefa foi criada para este exemplo e apagada em seguida, com `DELETE` retornando 204.

**MEMBER tentando excluir tarefa (`DELETE /workspaces/:workspaceId/tasks/:taskId`, 403)**

```bash
curl -s -w "\nHTTP %{http_code}\n" -X DELETE https://orkest-api.vercel.app/workspaces/<workspaceId>/tasks/<taskId> \
  -H "Authorization: Bearer <accessToken de Ana>"
```

```json
{"error":"Permissão insuficiente."}
HTTP 403
```

**Cadastro com a demo fechada (`POST /auth/register`, 403)**

```bash
curl -s -w "\nHTTP %{http_code}\n" -X POST https://orkest-api.vercel.app/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Visitante","email":"visitante@orkest.com.br","password":"senha123"}'
```

```json
{"error":"Cadastro desativado nesta instância."}
HTTP 403
```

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

Acesse `http://localhost:5173`. O front precisa da API rodando. A variável `VITE_API_URL` aponta para a API. Para ver o modo demo localmente, defina `VITE_DEMO_MODE=true` no `.env` do front.

## Configuração

As variáveis da API ficam no `.env` da raiz (ou nas variáveis do projeto na Vercel). As do front ficam no `.env` de `task-manager-web/`. As variáveis `VITE_*` são lidas no build, então mudar uma delas exige gerar o build de novo.

**API**

| Variável | Padrão | Descrição |
|---|---|---|
| `DATABASE_URL` | nenhum (obrigatória) | Conexão do PostgreSQL usada pela API em runtime. Na Neon, use a URL com pooler (host com `-pooler`) |
| `DIRECT_URL` | igual a `DATABASE_URL` | Conexão direta usada pelo CLI do Prisma (migrate e seed). Na Neon, use a URL direta, sem `channel_binding=require` |
| `JWT_SECRET` | nenhum (obrigatória) | Segredo que assina o access token (HS256). Use um valor forte e exclusivo |
| `JWT_REFRESH_SECRET` | nenhum (obrigatória) | Segredo que assina o refresh token. Deve ser diferente de `JWT_SECRET` |
| `PORT` | `3333` | Porta HTTP da API |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:5174` | Origens do front que podem chamar a API, separadas por vírgula, sem barra no final |
| `REGISTRATION_ENABLED` | ligado | `false` desliga `POST /auth/register`, que responde 403. Qualquer outro valor deixa ligado |
| `AUTH_RATE_LIMIT_WINDOW_MS` | `900000` (15 min) | Janela do limite de tentativas com erro em login e cadastro |
| `AUTH_RATE_LIMIT_MAX` | `10` | Tentativas com erro permitidas por janela, por instância |
| `TRUST_PROXY` | desligado | Número de proxies na frente da API. Na Vercel, `1`. Sem a variável, `X-Forwarded-For` é ignorado |

**Front**

| Variável | Padrão | Descrição |
|---|---|---|
| `VITE_API_URL` | nenhum (obrigatória) | URL base da API usada pelo Axios. Local: `http://localhost:3333` |
| `VITE_DEMO_MODE` | desligado | `true` mostra os botões Preencher como ADMIN e MEMBER e o aviso de dados reiniciados |
| `VITE_REGISTRATION_ENABLED` | ligado | `false` esconde o link "Cadastre-se" e faz `/register` redirecionar para `/login` |

O `.env.test`, versionado, contém só valores de teste. Ele é usado pela suíte e não precisa ser alterado. Os `.env.example` de cada projeto listam as mesmas variáveis com comentários.

## Deploy

A demo roda em três serviços: a API e o front na Vercel, em dois projetos separados, e o banco no Neon. O reset diário roda no GitHub Actions. Os dois projetos da Vercel usam Node.js 22.x, a mesma versão do workflow de reset. O CI testa a API e o front com Node 20 e 22.

**Projeto da API na Vercel**

- Root Directory: a raiz do repositório.
- Framework Preset: Express. A entrada é [src/app.ts](src/app.ts), que exporta o app por `export default` e não chama `listen`. Por isso a Vercel usa a detecção zero-config, sem `vercel.json`.
- Node.js: 22.x.
- O [.vercelignore](.vercelignore) deixa de fora `tests/`, `docs/`, `.github/`, `scripts/` e os arquivos `.env*`.
- Variáveis: todas cadastradas como sensíveis (Secret) no painel da Vercel: `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS`, `REGISTRATION_ENABLED` e `TRUST_PROXY`.

**Projeto do front na Vercel**

- Root Directory: `task-manager-web`.
- Framework Preset: Vite.
- Node.js: 22.x.
- [task-manager-web/vercel.json](task-manager-web/vercel.json) reescreve todas as rotas para `/index.html`, para que o React Router funcione ao abrir uma URL direta.
- Variáveis: `VITE_API_URL`, `VITE_DEMO_MODE` e `VITE_REGISTRATION_ENABLED`, cadastradas como Config. Elas vão para o bundle que o navegador baixa, então não são segredo.

**Banco no Neon**

- A API usa a URL pooled em `DATABASE_URL`. O CLI do Prisma usa a URL direta, em `DIRECT_URL`, no seu computador e no workflow de reset.
- As duas URLs vão sem `channel_binding=require`. O CLI do Prisma recusa esse parâmetro quando o servidor não usa channel binding ([decisão 14](#14-conexões-pooled-e-direta-no-neon)).
- As migrations não rodam no build da Vercel. Elas são aplicadas à mão, com `npx prisma migrate deploy` e a `DIRECT_URL`. Assim um deploy não altera o schema sem que alguém tenha olhado a migration, e o CLI não passa pelo pooler, que não é indicado para migrations.

**Secret do GitHub**

- `DEMO_DATABASE_URL`: conexão direta do banco da demo. Usada pelo reset diário. A trava do workflow recusa o banco se o nome não terminar em `_demo` ([decisão 15](#15-reset-diário-com-trava-no-nome-do-banco)).

**Reset diário**

- Roda todo dia às 06:00 UTC (03:00 em Brasília) e também pelo botão **Run workflow** do workflow "Reset da demo".
- Executa a trava, instala as dependências e roda `npx prisma db seed` com a URL da demo. O seed apaga as contas da demo e recria os dados.
- As contas da demo são `demo@orkest.com.br` (ADMIN), `ana@orkest.com.br` e `carlos@orkest.com.br` (MEMBER), todas com a senha `demo1234`.

## Testes

### Como executar

Pré-requisito: Docker, para o banco de teste da API. O banco sobe em `localhost:5433`, para não colidir com o Postgres de desenvolvimento.

```bash
# API (na raiz do repositório)
npm run test:db:up   # sobe o Postgres 16 de teste (docker-compose.test.yml)
npm test             # aplica as migrations e roda os testes em série (jest --runInBand)
npm run test:db:down # derruba o banco de teste e descarta os dados

# Front (em task-manager-web/)
npm test             # vitest run, uma vez
npm run test:watch   # modo interativo
npm run lint         # eslint
npm run typecheck    # tsc -b --noEmit
```

A suíte da API usa Jest, ts-jest e Supertest. Ela importa o app exportado por [src/app.ts](src/app.ts), sem abrir servidor, e roda contra o PostgreSQL real. Antes de cada teste, as tabelas são limpas com `TRUNCATE ... CASCADE`. A suíte se recusa a rodar se o nome do banco não terminar em `_test`.

A suíte do front usa Vitest, jsdom, Testing Library e MSW. O MSW intercepta as chamadas do Axios, então os testes não precisam da API. Depois de cada teste, `vi.unstubAllEnvs()` desfaz as variáveis `VITE_*` alteradas, para que um teste não afete o seguinte.

### Contagem por arquivo

Contagem medida nos relatórios das duas suítes (`npx jest --runInBand --json` na API e `npx vitest run` no front).

**API (118 testes, 12 arquivos)**

| Arquivo | Testes | Cobre |
|---------|--------|-------|
| [tests/auth.test.ts](tests/auth.test.ts) | 16 | Registro (201, sem `passwordHash`, 409 para e-mail repetido), login (200, 401 com senha errada e e-mail inexistente), `/auth/me` sem e com token inválido, rotação e invalidação do refresh token |
| [tests/cors.test.ts](tests/cors.test.ts) | 5 | Origem permitida e origem bloqueada, sem credentials, e leitura da lista `CORS_ORIGINS` |
| [tests/demo-guard.test.ts](tests/demo-guard.test.ts) | 9 | Trava do reset (`scripts/check-demo-db.mjs`): aceita `_demo`, recusa sem variável, URL inválida, outro protocolo, e não mostra a senha na mensagem |
| [tests/errors.test.ts](tests/errors.test.ts) | 5 | Corpo acima de 10 kB (413), JSON malformado (400), rota inexistente (404) e erro inesperado (500 genérico, sem stack) |
| [tests/headers.test.ts](tests/headers.test.ts) | 2 | Ausência de `X-Powered-By`, em respostas normais e de erro |
| [tests/members.test.ts](tests/members.test.ts) | 15 | Só ADMIN convida, altera role ou remove; 404 para e-mail inexistente; 409 para membro repetido; dono protegido (403); `memberId` de outro workspace (404); remover membro desatribui as tarefas dele só no workspace |
| [tests/rateLimit.test.ts](tests/rateLimit.test.ts) | 4 | Limite de tentativas com erro em login e cadastro (429), e logins com sucesso que não contam |
| [tests/registration.test.ts](tests/registration.test.ts) | 5 | Cadastro fechado por `REGISTRATION_ENABLED` (403, sem criar usuário), cadastro ligado por padrão e senha de 6 caracteres |
| [tests/settings.test.ts](tests/settings.test.ts) | 5 | Leitura de `TRUST_PROXY` (padrão `false`, inteiros positivos, valor inválido) |
| [tests/tasks.test.ts](tests/tasks.test.ts) | 22 | Criação (400 sem título, com `title` que não é texto, com responsável que não é membro ou com `assigneeId` vazio), filtros `status` e `assigneeId`, edição com validação de tipo e de responsável, 404 para tarefa de outro workspace, MEMBER só edita as próprias tarefas e pode reatribuí-las, só ADMIN exclui, 403 para não membro em todas as rotas |
| [tests/validation.test.ts](tests/validation.test.ts) | 18 | Schemas zod de registro, criação e renomeação de workspace, e convite de membro (campo ausente, tipo errado, senha de 6 caracteres); role do convite; role na troca de membro (ausente, tipo errado, valor fora da lista) |
| [tests/workspaces.test.ts](tests/workspaces.test.ts) | 12 | Criador vira ADMIN, listagem só com workspaces do usuário, 403 para não membro, PUT e DELETE por MEMBER (403) e por ADMIN, DELETE em cascata de tarefas e membros |

**Front (41 testes, 10 arquivos)**

| Arquivo | Testes | Cobre |
|---------|--------|-------|
| [src/api/axios.test.ts](task-manager-web/src/api/axios.test.ts) | 7 | Fila de refresh: 401 simultâneos geram um único refresh, token substituído é repetido, refresh que falha limpa a sessão, sem refresh token redireciona, sem loop no retry, `/auth/me` renova e `/auth/login` não redireciona |
| [src/api/errors.test.ts](task-manager-web/src/api/errors.test.ts) | 4 | `getErrorMessage`: mensagem da API, mensagem genérica sem o campo `error`, erro de rede e erro inesperado |
| [src/hooks/useTasks.test.tsx](task-manager-web/src/hooks/useTasks.test.tsx) | 2 | Erro 403 na edição chega ao `onError` com a mensagem da API e recarrega o quadro; erro de rede na criação |
| [src/pages/Dashboard.test.tsx](task-manager-web/src/pages/Dashboard.test.tsx) | 4 | ADMIN vê o × e MEMBER não vê; cada tarefa aparece na coluna do seu status; a faixa de erro mostra a mensagem da API e pode ser fechada |
| [src/pages/Login.demo.test.tsx](task-manager-web/src/pages/Login.demo.test.tsx) | 9 | Modo demo: os botões preenchem sem chamar a API, o envio faz o login real, credencial recusada mostra erro; cadastro fechado esconde o link |
| [src/pages/Login.test.tsx](task-manager-web/src/pages/Login.test.tsx) | 2 | Login com sucesso salva os tokens e navega; credencial inválida mostra o erro sem mexer em `window.location` |
| [src/pages/Register.test.tsx](task-manager-web/src/pages/Register.test.tsx) | 4 | Cadastro com sucesso, nome vazio barrado pelo formulário, `minlength` de 6 declarado, erro da API mostrado na tela |
| [src/App.test.tsx](task-manager-web/src/App.test.tsx) | 2 | `/register` redireciona para `/login` com cadastro fechado, e mostra a tela sem a variável |
| [src/routes/PrivateRoute.test.tsx](task-manager-web/src/routes/PrivateRoute.test.tsx) | 2 | Sem sessão redireciona para `/login`; com sessão renderiza o conteúdo |
| [src/utils/dragUpdate.test.ts](task-manager-web/src/utils/dragUpdate.test.ts) | 5 | Cálculo do drag and drop: mesma coluna, fora de qualquer coluna, outra coluna, tarefa ausente e status já igual |

### Resultado da última execução

| Suíte | Testes | Arquivos | Resultado | Tempo | Ambiente |
|-------|--------|----------|-----------|-------|----------|
| API (`npm test`) | 118 | 12 | 118 passando, 0 falhas | 12,7 s | Node 24.13.1, PostgreSQL 16.16 em `localhost:5433` |
| Front (`npm test`) | 41 | 10 | 41 passando, 0 falhas | 11,9 s | Node 24.13.1 |

Nesta mesma execução, o lint, o typecheck e o build do front também passaram, com e sem `VITE_DEMO_MODE=true`. O CI roda as suítes com Node 20 e 22. Esta execução local usou só o Node 24.13.1.

### Bugs encontrados pelos testes

Cinco bugs foram encontrados pelos testes e corrigidos. Quatro são da API, e o quinto é do front.

1. **`PATCH /tasks/:taskId` aceitava `assigneeId` de quem não é membro do workspace.** Agora retorna 400, com a mesma validação da criação ([decisão 5](#5-validação-de-assigneeid-compartilhada-entre-criação-e-edição)). Teste: `PATCH com assigneeId de quem não é membro retorna 400 e não altera a tarefa`.
2. **`POST /tasks` com `assigneeId: ""` respondia 500.** A checagem antiga era `if (assigneeId)`, que deixa passar a string vazia. Agora retorna 400. Teste: `retorna 400 quando assigneeId é string vazia`.
3. **Remover um membro deixava as tarefas dele apontando para um usuário fora do workspace.** Agora a remoção e a desatribuição rodam na mesma transação ([decisão 3](#3-remoção-de-membro-e-desatribuição-na-mesma-transação)). Teste: `a tarefa continua existindo com assigneeId null; outros workspaces não são afetados`.
4. **Status inválido no `PATCH` de tarefa, ou no filtro `?status=`, causava 500.** Agora retorna 400, com a lista de valores aceitos. Testes: `PATCH com status inválido retorna 400` e `GET com ?status= inválido retorna 400`.
5. **No front, um 401 de `/auth/login` disparava o redirecionamento do interceptor do Axios.** O redirecionamento apagava a mensagem de erro do formulário, e o usuário não via o motivo da falha. Agora o interceptor ignora `/auth/login` e `/auth/register`, e o `/auth/me` continua renovando a sessão. Teste: `401 em /auth/login não chama o refresh, não redireciona e devolve o erro ao chamador`, em [task-manager-web/src/api/axios.test.ts](task-manager-web/src/api/axios.test.ts).

## CI

O workflow [.github/workflows/tests.yml](.github/workflows/tests.yml) se chama `Tests`. Roda em todo `push` e em todo `pull_request`, com dois jobs.

**Testes da API (Node 20 e 22)**

- Matriz `[20, 22]`, com `fail-fast: false`.
- Serviço `postgres:16` com o banco `orkest_test`, exposto na porta `5433` do host, com healthcheck `pg_isready`.
- Passos: checkout, setup do Node com cache do npm, `npm ci`, `npx prisma generate`, `npx prisma migrate deploy` no banco de teste e `npm test`.

**Front-end (Node 20 e 22)**

- Matriz `[20, 22]`, com `fail-fast: false`, na pasta `task-manager-web`.
- Passos: checkout, setup do Node, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` e `npm run build`.

O reset diário tem um workflow separado, descrito em [Deploy](#deploy) e na [decisão 15](#15-reset-diário-com-trava-no-nome-do-banco). Ele não roda nos pushes nem nos pull requests.

## Próximos passos

Estas ainda não foram feitas:

- Seletor de responsável no diálogo de nova tarefa e tela de membros no front.
- Paginação na listagem de tarefas.
- Tokens fora do `localStorage`, por exemplo em cookie httpOnly.
- Store compartilhado para o rate limit, se a API passar a rodar em mais de uma instância com tráfego real.

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
