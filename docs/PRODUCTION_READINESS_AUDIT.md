# Auditoria de prontidão para produção

**Data:** 27/12/2026  
**Branch de referência:** `feature/bootstrap`  
**Commit auditado:** `b48346603bbb800050ade5c219ca7696b21e1e95`  
**Branch de trabalho:** `audit/production-readiness`

## Conclusão executiva

O repositório é um bootstrap de monorepositório, não uma aplicação operacional pronta para produção. A estrutura tecnológica está iniciada (NestJS, Next.js, Expo, PostgreSQL/PostGIS, Prisma, pnpm e Turbo), mas os fluxos centrais ainda são exemplos estáticos ou contratos preliminares. O build/typecheck ainda não foi validado com sucesso pela CI de referência.

**Estado:** NÃO APTO para produção, pagamentos reais, encomendas reais ou operação logística.

## Achados críticos (P0 — antes de qualquer piloto real)

1. **Autenticação e autorização ausentes.** Não existem módulos de autenticação, sessão/token, guards, políticas RBAC ou validação de ownership. Os controllers `/orders` e `/sellers` estão expostos sem protecção.
2. **Encomendas não persistem.** `POST /orders` ignora quase todo o body, cria um UUID em memória e devolve subtotal, transporte, taxa e total fixos. `GET /orders/:id` devolve sempre um estado demonstrativo sem consultar a base de dados.
3. **Marketplace demonstrativo.** `GET /sellers` usa uma lista constante em memória e `/sellers/featured` inventa produtos/preços/stock. Não consulta Prisma nem calcula distância real.
4. **Pagamento sem integração ou reconciliação.** O schema tem uma entidade Payment preliminar, mas não há adapter de fornecedor, assinatura/verificação de webhook, estado transaccional, reconciliação, reembolso ou prevenção de confirmação indevida.
5. **Stock sem operações seguras.** Existem tabelas de inventário/reserva, mas não há serviço transaccional para reservar/libertar stock, expirar reservas ou impedir overselling em concorrência.
6. **CI bloqueada na instalação.** O primeiro workflow falha com `ERR_PNPM_IGNORED_BUILDS` para `@prisma/client` e `prisma`; o `allowBuilds` continha texto em vez de booleanos. O mesmo log avisa que `pnpm@11.13.0` está quebrado/depreciado. Correcções iniciais foram aplicadas apenas nesta branch; aguarda-se nova execução.

## Achados altos (P1 — antes de beta pública)

- **Aplicação mobile:** apenas `apps/mobile/app/index.tsx` está implementado. A troca Cliente/Vendedor/Entregador/Admin muda somente o destaque visual; não há autenticação, ecrãs separados, navegação real, API, carrinho, checkout, pedidos, tracking ou perfil. A lista de vendedores é fixa.
- **Painel administrativo:** há uma única página. Indicadores e encomendas são dados fixos; links `href="#"` não navegam; não há sessão, permissões, listagens ou operações CRUD.
- **Persistência/migrações:** o schema Prisma existe, mas não foram encontradas migrações versionadas nem seed. Também não existe PrismaService ou módulo de acesso à base de dados registado na API.
- **Validação:** `POST /orders` aceita `Record<string, unknown>` sem DTO, regras de domínio ou validação de quantidades, preço, morada e método de entrega.
- **CORS e documentação:** a API aceita qualquer origem quando `CORS_ORIGIN` não está definida (`origin: true`) e publica Swagger sempre em `/docs`. Definir allowlist explícita e controlar exposição em produção.
- **Modelo de negócio incompleto:** encomendas não guardam subtotal, taxa de entrega, taxa da plataforma, total, moeda nem snapshot das regras comerciais. As regras financeiras documentadas ainda não estão ligadas ao fluxo de encomendas.
- **Logística:** a entrega tem estado e estafeta, mas não tem histórico de posições/ETA, prova de entrega estruturada nem fluxo operacional de atribuição e conclusão.
- **Segurança operacional:** o Docker Compose usa credenciais previsíveis de desenvolvimento (`gas/gas`), publica portas sem healthchecks e não define autenticação/isolamento de Redis. Não reutilizar esta configuração em produção.
- **Testes:** não foram encontrados testes unitários, integração ou E2E. O workflow actual executa install, typecheck e build, mas não executa lint ou test.

## Achados de experiência e interface

- O mobile não cobre as jornadas apresentadas na referência: pesquisa e filtro, mapa/lista, detalhe do vendedor/produto, carrinho, checkout, pagamento, confirmação, tracking, histórico e perfil.
- Os perfis vendedor e entregador precisam de áreas de trabalho próprias: produtos, stock, pedidos, atribuição de entrega, disponibilidade e histórico.
- O painel administrativo precisa de páginas operacionais para aprovação de vendedores/estafetas, catálogo, encomendas, pagamentos, clientes, suporte, auditoria e configuração.
- Faltam estados de loading, vazio, erro, offline, sucesso, validação de formulários, acessibilidade e navegação por teclado no painel.
- Manter português de Angola, Kz, contactos `+244`, moradas locais e feedback claro. Preços, ratings, distância e disponibilidade não podem ser fabricados.

## Plano incremental de implementação

### Fase 0 — estabilizar a base
- Corrigir a instalação determinística e garantir CI verde.
- Configurar Prisma Client/PrismaService, migrações versionadas, seed exclusivamente local e health/readiness checks.
- Definir ambiente de desenvolvimento/teste/produção e separar segredos.

### Fase 1 — identidade e segurança
- Registo/login por telefone, OTP com expiração e limites, sessões/refresh, recuperação e revogação.
- RBAC real no backend e ownership por recurso; aprovação de vendedor/estafeta.
- DTOs, validação global, rate limits, CORS por allowlist, logs e auditoria.

### Fase 2 — marketplace e encomendas
- CRUD de vendedores, produtos, preços, disponibilidade e inventário via Prisma.
- Pesquisa/filtros/área de entrega, moradas e coordenadas verificadas.
- Carrinho e encomendas persistidas com snapshot de preços/taxas e transacções atómicas de stock.
- Estados e histórico de encomenda com regras explícitas de transição.

### Fase 3 — pagamentos e logística
- Integrar fornecedores apenas após escolher contratos/adquirência e credenciais de teste.
- Webhooks assinados, idempotência, reconciliação, reembolsos e nunca confiar no retorno do cliente.
- Fluxo de atribuição, recolha, rota, ETA, estados, prova de entrega e notificações.
- Começar com uma área operacional piloto definida e validar requisitos de transporte de GPL.

### Fase 4 — interfaces completas
- Mobile com jornadas separadas para cliente, vendedor e estafeta; admin fica no painel web.
- Painel administrativo ligado a endpoints reais, permissões e auditoria.
- Estados de interface completos, acessibilidade, responsividade e UX para rede instável.

### Fase 5 — qualidade e lançamento
- Testes unitários, integração com PostgreSQL/Redis de teste e E2E dos principais fluxos.
- CI com lint, typecheck, testes, migração validada e builds.
- Observabilidade, backups e teste de restauro, gestão de incidentes, segurança e deploy de staging.
- Piloto controlado antes de activar pagamentos e operações em produção.

## Decisões de negócio necessárias

O ficheiro `docs/DECISIONS.md` já identifica decisões ainda abertas: venda/troca de botija, área inicial, cancelamentos/reembolsos, mínimo de liquidação, reconciliação de dinheiro, fornecedor de pagamentos, requisitos de transporte de GPL e tarifas. Não inventar estes valores no código: manter configuração explícita até aprovação.

## Limites desta auditoria

A revisão foi feita a partir da árvore e do conteúdo versionado. Não foi possível executar comandos locais no repositório a partir desta auditoria. A única execução de testes observada foi o GitHub Actions, que falhou durante `pnpm install` antes de chegar ao typecheck/build. A nova execução após as correcções de instalação deve ser consultada antes de marcar a base como validada.
