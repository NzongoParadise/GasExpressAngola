# Auditoria de prontidão para produção

**Data:** 28/12/2026
**Branch de referência:** `feature/bootstrap`  
**Commit auditado:** `84871df999504a9789607f898e774a3322ec5bdd`
**Branch de trabalho:** `audit/production-readiness`

## Conclusão executiva

O repositório evoluiu do bootstrap para uma base parcial funcional: autenticação OTP com sessões, autorização por papéis, onboarding/aprovação inicial de vendedores, catálogo ligado à base de dados e gestão básica de produto/preço/stock. Continua NÃO APTO para produção porque encomendas, pagamentos e logística operacionais, E2E, observabilidade, recuperação e staging não estão concluídos. A CI do commit `5ae3a56` passou, segundo o registo em `docs/IMPLEMENTATION_STATUS.md`; o commit auditado `84871df` ainda precisa de validação CI própria.

**Estado:** NÃO APTO para produção, pagamentos reais, encomendas reais ou operação logística.

## Achados críticos (P0 — antes de qualquer piloto real)

1. **Checkout e encomendas indisponíveis por segurança.** Os endpoints `/orders` retornam explicitamente 501 até existirem persistência, reserva transaccional e ownership. Não implementar checkout usando valores de demonstração.
2. **Integração SMS pendente.** O adapter existente é apenas desenvolvimento e recusa envio em produção; é necessária decisão/contrato com fornecedor antes de activar autenticação de utilizadores finais.
3. **Stock concorrente ainda sem reserva operacional.** Ajustes de stock do vendedor usam transacção/bloqueio, mas ainda não existe reserva/libertação de encomendas com idempotência e teste PostgreSQL de concorrência.
4. **Cálculo de checkout incompleto.** A calculadora financeira existe, mas faltam valores aprovados de rota/taxas e snapshot financeiro na encomenda. Não inventar configurações.
5. **Validação CI da ponta actual.** A documentação regista CI verde no commit `5ae3a56`, não no commit `84871df`; é preciso verificar a execução correspondente ao HEAD.

## Achados altos (P1 — antes de beta pública)

- **Aplicação mobile:** cliente consulta catálogo real; login OTP, candidatura e stock básico do vendedor existem. Faltam checkout, pedidos, tracking, jornada completa de vendedor/estafeta e estados offline.
- **Painel administrativo:** há sessão OTP de ADMIN, proxy server-side, aprovação inicial e gestão do catálogo global; faltam gestão de clientes/estafetas, suspensão/rejeição, encomendas e operações financeiras.
- **Persistência/migrações:** PrismaService e duas migrações versionadas existem; ainda faltam entidades/snapshots financeiros e testes integrados abrangentes de encomendas.
- **Privacidade do stock:** `featured` e detalhe público devolviam `availableQuantity` exacto. Nesta revisão, o campo foi removido das respostas públicas, contratos partilhados e UI. Falta a configuração de visibilidade EXACT/RANGE caso seja aprovada e necessária.
- **CORS e documentação:** allowlist explícita e Swagger não produtivo condicionado já estão implementados.
- **Logística:** estados base existem no schema, mas faltam atribuição, histórico de posições/ETA, prova e transições auditadas.
- **Segurança operacional:** Docker Compose é apenas local; credenciais são previsíveis, Redis não tem isolamento/credencial local e faltam healthchecks de serviços/observabilidade. Não usar em produção.
- **Testes:** existem testes unitários de auth, seller/admin e finanças; ainda não existem testes E2E nem teste real de concorrência de inventário/encomenda.

## Achados de experiência e interface

- O mobile não cobre as jornadas apresentadas na referência: pesquisa e filtro, mapa/lista, detalhe do vendedor/produto, carrinho, checkout, pagamento, confirmação, tracking, histórico e perfil.
- Os perfis vendedor e entregador precisam de áreas de trabalho próprias: produtos, stock, pedidos, atribuição de entrega, disponibilidade e histórico.
- O painel administrativo precisa de páginas operacionais para aprovação de vendedores/estafetas, catálogo, encomendas, pagamentos, clientes, suporte, auditoria e configuração.
- Faltam estados de loading, vazio, erro, offline, sucesso, validação de formulários, acessibilidade e navegação por teclado no painel.
- Manter português de Angola, Kz, contactos `+244`, moradas locais e feedback claro. Preços, ratings, distância e disponibilidade não podem ser fabricados.

## Plano incremental de implementação

### Prioridades com dependências e aceitação

#### P0 — segurança e bloqueios antes de piloto

1. Integrar o fornecedor SMS aprovado e testar entrega/erros sem expor OTP. Depende de decisão comercial e credenciais sandbox; risco: autenticação indisponível. Aceitação: adapter real testado, sem OTP em produção em respostas/logs.
2. Rever cada endpoint privado por papel e ownership; expandir testes de acesso negativo. Depende da definição dos recursos privados; risco: IDOR em módulos novos. Aceitação: matriz de acesso coberta por testes.
3. Implementar encomendas com idempotência, snapshot de preço/endereço, estado e reservas atómicas de stock. Depende da confirmação das regras de transporte/taxas; risco: overselling e totais incorretos. Aceitação: testes PostgreSQL concorrentes e ownership.
4. Manter contagem de stock interna protegida. A projecção pública desta branch já omite quantidades exactas; aceitação: testes de contrato para cada resposta pública e endpoints autorizados separados.

#### P1 — beta funcional

1. Completar onboarding/gestão de vendedores e estafetas, incluindo rejeição/suspensão; depende de regras operacionais. Aceitação: transições autorizadas e auditadas.
2. Ligar journeys mobile/admin às operações reais de encomenda, entrega e catálogo. Depende dos endpoints P0. Aceitação: testes de integração, loading/erro/offline e nenhuma acção simulada.
3. Implementar atribuição, recolha, entrega e prova, com tracking mínimo. Depende da área piloto, mapas/rotas e conformidade GPL. Aceitação: transições e ownership testados.
4. Cobrir com PostgreSQL E2E as operações críticas, incluindo concorrência e idempotência.

#### P2 — prontidão operacional

1. Observabilidade, logs estruturados, alertas e retenção minimizada; depende da escolha de fornecedor.
2. Backups e restauro verificados, ambiente de staging e rollback documentado.
3. Aprovar decisões comerciais e legais antes de activar checkout/logística.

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

A árvore local estava sincronizada com `origin/audit/production-readiness` no commit `84871df`. Foram inspeccionados os documentos obrigatórios, os controllers registados, o schema Prisma, a configuração CI e código representativo de auth, seller, admin e marketplace. A validação local foi tentada, mas o sandbox bloqueou o launcher pnpm ao renomear ficheiros na store global fora do workspace; não foi possível executar os testes/build nesta sessão. Não foi ligada nem alterada qualquer base de dados.
