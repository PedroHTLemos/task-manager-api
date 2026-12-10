# Orkest: front-end

Interface do [Orkest](../README.md), um gerenciador de tarefas por equipe feito com React 19, Vite 8 e TypeScript.

Este README cobre só o front. A documentação completa, com a API, as decisões técnicas, as variáveis de ambiente e o deploy, está no [README da raiz](../README.md).

## Rodar localmente

```bash
cp .env.example .env   # ajuste VITE_API_URL para a API local
npm install
npm run dev
```

Acesse `http://localhost:5173`. A API precisa estar rodando (ver [Como rodar](../README.md#como-rodar)).

Para ver o modo demo, defina `VITE_DEMO_MODE=true` no `.env`. Os botões da tela de login passam a preencher as contas de demonstração.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento do Vite |
| `npm run build` | Typecheck e build de produção em `dist/` |
| `npm test` | Roda a suíte com Vitest, uma vez |
| `npm run test:watch` | Roda a suíte em modo interativo |
| `npm run lint` | ESLint |
| `npm run typecheck` | Typecheck sem gerar arquivos |

As variáveis `VITE_*` são lidas no build. A lista completa está em [Configuração](../README.md#configuração).

## Testes

A suíte tem 41 testes em 10 arquivos, com Vitest, jsdom, Testing Library e MSW. A contagem por arquivo está em [Testes](../README.md#testes).
