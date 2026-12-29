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
   pnpm.cmd install --frozen-lockfile --store-dir node_modules/.pnpm-store
   pnpm --filter @gas/api db:generate
   ```

4. Criar a migração inicial na primeira instalação local:

   ```powershell
   pnpm --filter @gas/api db:migrate:dev --name init
   ```

   A pasta de migrações criada em `apps/api/prisma/migrations` deve ser versionada no Git. Em ambientes partilhados ou de produção, aplicar apenas migrações já versionadas com `pnpm --filter @gas/api db:migrate:deploy`; não usar `db push` nem criar migrações directamente em produção.

5. Configurar o endereço da API para a aplicação mobile através da variável `EXPO_PUBLIC_API_BASE_URL`:

   - Android Emulator: `http://10.0.2.2:4000`.
   - iOS Simulator: `http://localhost:4000`.
   - Telemóvel físico: usar o IP LAN do computador na mesma rede Wi-Fi, por exemplo `http://192.168.x.x:4000`.

   Em desenvolvimento, se a variável estiver ausente, o app usa o endereço local adequado ao simulador. Para apontar para um dispositivo físico ou outro ambiente, defina `EXPO_PUBLIC_API_BASE_URL` antes de iniciar o Expo. Builds fora de desenvolvimento exigem um URL HTTPS configurado; não inclua tokens nem segredos nesta variável.

6. Iniciar as aplicações:

   ```powershell
   pnpm dev
   ```

## Autenticação em desenvolvimento

A API inclui endpoints de registo por OTP, início de sessão, consulta da sessão e logout:

- `POST /auth/otp/request` — pede um código de registo (`purpose: "REGISTER"`) ou login (`purpose: "LOGIN"`).
- `POST /auth/otp/verify` — valida o código e devolve um token Bearer.
- `GET /auth/me` — consulta o utilizador autenticado.
- `POST /auth/logout` — revoga a sessão actual.

Os números são normalizados para o formato angolano `+244`. O código expira em cinco minutos e tem limite de tentativas e de pedidos. O auto-registo atribui apenas o papel `CUSTOMER`; os papéis administrativos, de vendedor e estafeta não podem ser escolhidos pelo cliente.

Para testes locais, configure `NODE_ENV=development`, `OTP_DEV_RETURN_CODE=true` e um `OTP_PEPPER` aleatório com pelo menos 32 caracteres. Pode gerar o segredo com:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

O adaptador actual só devolve o código de depuração em desenvolvimento. **Não existe ainda integração com um fornecedor SMS real**; fora de desenvolvimento o pedido de OTP responde com serviço indisponível até o fornecedor ser configurado. Não active o código de depuração em staging ou produção.

## Painel administrativo

O painel Next.js usa OTP de login e aceita apenas utilizadores com o papel `ADMIN`. O token da API nunca é entregue ao JavaScript do navegador: o Next.js guarda-o num cookie `HttpOnly`, `SameSite=Strict` e `Secure` em produção. As rotas internas fazem proxy autenticado para a API.

Configure `API_INTERNAL_URL` com o endereço privado da API, por exemplo `http://localhost:4000` em desenvolvimento ou a URL privada do serviço no ambiente de deploy. O painel apresenta candidaturas reais em `GET /admin/sellers/pending` e permite aprová-las através da API protegida.

Não existe auto-registo administrativo. Para provisionar o primeiro administrador, a conta do telefone indicado tem de existir e estar verificada por OTP. Um operador com acesso controlado à base de dados executa uma única vez:

```powershell
$env:ADMIN_BOOTSTRAP_CONFIRM = "I_UNDERSTAND_THIS_CREATES_THE_FIRST_ADMIN"
pnpm --filter @gas/api db:bootstrap-admin +244923456789
Remove-Item Env:ADMIN_BOOTSTRAP_CONFIRM
```

O comando recusa executar se já existir um administrador. Não exponha a credencial da base de dados nem este comando numa rota pública. A integração de SMS real ainda tem de ser configurada antes de o login OTP funcionar em produção.

## Comandos úteis

- `pnpm typecheck` — verifica os tipos TypeScript.
- `pnpm build` — compila as aplicações.
- `pnpm.cmd --filter @gas/mobile build` — exporta o bundle de produção Android com Expo; não gera APK/AAB.
- Em PowerShell, iniciar o Expo Go: `Set-Location apps/mobile` e depois `pnpm.cmd exec expo start --lan`. Ligue o telefone à mesma rede Wi-Fi e leia o QR code no Expo Go.
- `pnpm --filter @gas/api test` — executa os testes unitários da API.
- `pnpm --filter @gas/api db:studio` — abre o Prisma Studio.
- `pnpm --filter @gas/api db:migrate:deploy` — aplica migrações versionadas.

## Estado e segurança

O repositório continua em desenvolvimento. O mobile já consulta o marketplace real, suporta login/registo OTP e permite candidatura/gestão básica de stock de vendedor aprovado. O painel já autentica administradores e permite aprovar vendedores. O checkout, histórico de encomendas, pagamentos e operações logísticas ainda não estão disponíveis; o fornecedor SMS real também não está integrado.

Não activar pagamentos, encomendas reais ou operações logísticas em produção até concluir autenticação, autorização, stock transaccional, integrações verificadas e testes ponta a ponta.

Nunca publicar ficheiros `.env`, tokens, credenciais ou chaves privadas. As credenciais do Docker Compose destinam-se apenas ao desenvolvimento local e devem ser substituídas por gestão segura de segredos em qualquer ambiente partilhado.
