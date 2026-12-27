# Gás Express Angola

Marketplace multi-vendedor para venda e entrega de gás em Angola.

Este monorepositório contém uma API NestJS, um painel administrativo Next.js, uma aplicação mobile Expo e contratos partilhados.

## Requisitos locais

- Node.js 24
- pnpm 11.13.1
- Docker Desktop com Docker Compose

## Preparar o ambiente local

1. Copiar o ficheiro de ambiente:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Iniciar PostgreSQL/PostGIS e Redis:

   ```powershell
   docker compose up -d
   ```

3. Instalar dependências e gerar o cliente Prisma:

   ```powershell
   pnpm install
   pnpm --filter @gas/api db:generate
   ```

4. Criar a migração inicial na primeira instalação local:

   ```powershell
   pnpm --filter @gas/api db:migrate:dev --name init
   ```

   A pasta de migrações criada em `apps/api/prisma/migrations` deve ser versionada no Git. Em ambientes partilhados ou de produção, aplicar apenas migrações já versionadas com `pnpm --filter @gas/api db:migrate:deploy`; não usar `db push` nem criar migrações directamente em produção.

5. Iniciar as aplicações:

   ```powershell
   pnpm dev
   ```

## Comandos úteis

- `pnpm typecheck` — verifica os tipos TypeScript.
- `pnpm build` — compila as aplicações.
- `pnpm --filter @gas/api db:studio` — abre o Prisma Studio.
- `pnpm --filter @gas/api db:migrate:deploy` — aplica migrações versionadas.

## Estado e segurança

O repositório continua em desenvolvimento. As integrações externas não usam credenciais reais. Não activar pagamentos, encomendas reais ou operações logísticas em produção até concluir autenticação, autorização, migrações versionadas, stock transaccional, integrações verificadas e testes ponta a ponta.

Nunca publicar ficheiros `.env`, tokens, credenciais ou chaves privadas. As credenciais do Docker Compose destinam-se apenas ao desenvolvimento local e devem ser substituídas por gestão segura de segredos em qualquer ambiente partilhado.
