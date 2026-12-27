# Estado da implementação

**Actualizado:** 27/12/2026  
**Branch de trabalho:** `audit/production-readiness`  
**Branch de referência:** `feature/bootstrap`

## Melhorias aplicadas nesta branch

- [x] Corrigida a política `allowBuilds` do pnpm para permitir apenas os scripts necessários de compilação do Prisma e dependências nativas; telemetria Scarf bloqueada.
- [x] Actualizado pnpm para a versão 11.13.1.
- [x] CORS da API restrito a origens configuradas; produção falha no arranque sem allowlist.
- [x] Swagger condicionado a ambiente não produtivo e `ENABLE_SWAGGER=true`.
- [x] ValidationPipe rejeita propriedades não permitidas e transforma DTOs.
- [x] Criado PrismaService com ligação/desligamento pelo ciclo de vida NestJS.
- [x] Criados `/health` (liveness) e `/health/ready` (PostgreSQL).
- [x] Criada e versionada migração inicial Prisma gerada a partir do schema.
- [x] API de marketplace passou a consultar vendedores aprovados, produtos e disponibilidade de stock no PostgreSQL, sem arrays fictícios em memória.
- [x] Contratos de catálogo usam valores monetários como strings decimais, não `number`.
- [x] Marketplace público tem pesquisa por nome, paginação e detalhe de produtos por vendedor aprovado.
- [x] Criados endpoints de OTP, registo, login, sessão actual e logout.
- [x] OTP com hash HMAC, expiração, cooldown, limite de pedidos/tentativas e consumo único; sessões com token aleatório, hash persistido e revogação.
- [x] Auto-registo atribui apenas `CUSTOMER`; papéis `ADMIN`, `SELLER` e `COURIER` não são auto-atribuíveis.
- [x] Guard de sessão Bearer e guard/decorator de papéis ligados à base de dados.
- [x] Migração versionada para OTP e sessões criada; a CI executa `migrate deploy` em PostgreSQL/PostGIS descartável.
- [x] Código OTP de depuração disponível apenas em `NODE_ENV=development` com `OTP_DEV_RETURN_CODE=true`; pepper obrigatório fora dos testes.
- [x] App mobile do cliente consulta vendedores/produtos reais, com pesquisa, refrescamento e estados de loading/erro/vazio.
- [x] Painel administrativo deixou de mostrar métricas/encomendas fictícias e consulta o readiness real da API.
- [x] Painel administrativo com login OTP apenas para contas ADMIN, cookie HttpOnly/SameSite=Strict e proxy server-side para a API.
- [x] Interface administrativa para listar candidaturas pendentes e aprovar vendedores, sem expor o token ao navegador.
- [x] Administração de catálogo global: listar, criar, activar/desactivar produtos e validar duplicados/capacidades; operações e auditoria na mesma transacção serializável.
- [x] Catálogo público de produtos activos com pesquisa e paginação.
- [x] Vendedor aprovado pode associar produtos do catálogo, definir/actualizar preço próprio e gerir stock; criação/preço/stock com auditoria transaccional.
- [x] Mobile do vendedor permite seleccionar produtos não associados, definir preço, actualizar preço e registar movimentos de stock.
- [x] Mobile com registo/login OTP, restauração de sessão no SecureStore e logout; formulário de candidatura e área inicial de gestão de stock do vendedor.
- [x] Candidatura de vendedor autenticada, com perfil pendente e papel `SELLER` sem aprovação automática.
- [x] Guard de vendedor aprovado; gestão de catálogo próprio, actualização de preço e ajuste de stock com bloqueio de linha, transacção, movimento e auditoria.
- [x] Endpoints administrativos para listar candidaturas pendentes e aprovar vendedores, protegidos por sessão e papel `ADMIN`.
- [x] Comando CLI de utilização única para provisionar o primeiro administrador, sem endpoint público de auto-promoção.
- [x] Criada calculadora financeira com Prisma.Decimal; tarifas e percentagens são inputs explícitos, sem defaults comerciais inventados.
- [x] Criados testes unitários para transporte mínimo, comissão, retenção e validação de entradas.
- [x] Endpoints de encomenda deixaram de devolver confirmações/valores fictícios; respondem 501 até autenticação, ownership, stock transaccional e persistência serem implementados.
- [x] CI passou a gerar Prisma Client, validar schema, aplicar migrações num PostgreSQL/PostGIS efémero, executar testes, typecheck e build.

## Validação observada

- [x] Instalação com `pnpm install --frozen-lockfile` concluída após a correcção da política de scripts.
- [x] Prisma Client gerado em CI.
- [x] `prisma validate` passou.
- [x] Migração inicial aplicada com sucesso num PostgreSQL/PostGIS descartável.
- [x] Typecheck e build passaram numa revisão da branch com Prisma ligado à API.
- [x] Suite Jest da API executada com sucesso, incluindo os testes da calculadora financeira.
- [x] Typecheck e build passaram na revisão após a integração inicial do marketplace mobile.
- [x] CI do commit `5ae3a568f27f6a1527ea771e50116840ff0d13ff` passou integralmente em 27/12/2026: instalação congelada, Prisma generate/validate, migrações aplicadas em PostgreSQL/PostGIS efémero, testes, typecheck e build. [Execução GitHub Actions](https://github.com/NzongoParadise/GasExpressAngola/actions/runs/52159677071).

A validação CI usa uma base de dados descartável criada pelo GitHub Actions. Nenhuma base de dados de produção foi ligada ou modificada.

## Bloqueios de produção ainda abertos

1. Integração com fornecedor SMS angolano, recuperação de conta, política de refresh/gestão de dispositivos e testes E2E de autenticação.
2. Aplicar guards, RBAC e verificação de ownership a todos os recursos privados; os guards base já existem, mas ainda não há módulos privados operacionais.
3. Gestão administrativa completa de utilizadores, estafetas, rejeição/suspensão de vendedores, relatórios e interface de operação além do catálogo global e aprovação inicial já implementados.
4. Relatórios de inventário e fluxos de stock adicionais (devoluções, perdas e contagem física); listagem, preço e ajuste básico por vendedor já existem.
5. Reserva/libertação de stock concorrente e idempotente.
6. Criação de encomenda transaccional, snapshot financeiro/endereço e histórico de estados.
7. Fornecedor de SMS/OTP, gateway de pagamentos, verificação de webhooks, reconciliação e reembolsos.
8. Atribuição de estafetas, tracking, ETA, prova de entrega e notificações.
9. Completar interfaces de vendedor/estafeta/admin; login, candidatura e stock básico do vendedor e aprovação administrativa já existem, mas faltam gestão de catálogo/preços completa, rejeição/suspensão, checkout, mapa, tracking e histórico do cliente.
10. Testes de integração e E2E, rate limits, logs estruturados, observabilidade, backups/restauro e deploy staging.

## Regra de segurança

Não activar pagamento real, checkout, stock operacional ou deploy de produção até estarem concluídos autenticação, autorização, migrações, operações transaccionais, integrações verificadas e testes ponta a ponta. Não substituir os valores comerciais em falta por números de demonstração.
