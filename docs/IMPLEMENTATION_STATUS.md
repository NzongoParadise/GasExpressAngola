# Estado da implementação

**Actualizado:** 28/12/2026
**Branch de trabalho:** `audit/production-readiness`  
**Branch de referência:** `feature/bootstrap`

## Auditoria incremental da branch

O commit de referência desta revisão é `b31cfe2` (`audit/production-readiness`), sincronizado com `origin/audit/production-readiness`. A branch `feature/bootstrap` continua preservada no commit `b483466`.

- A API tem 40 ficheiros TypeScript em `src`, incluindo autenticação OTP/sessões, guards RBAC, onboarding e catálogo de vendedores, administração de catálogo, saúde/readiness e calculadora financeira.
- O mobile consulta catálogo real e inclui login OTP, candidatura e stock básico; o painel inclui sessão administrativa, aprovação inicial de vendedores e catálogo global.
- `POST /orders` e `GET /orders/:id` continuam deliberadamente indisponíveis (501); não há checkout fictício nem persistência incompleta de encomendas.
- Os endpoints públicos de vendedores devolviam quantidade exacta de stock apesar de não existir configuração de visibilidade. Esta revisão removeu o campo `availableQuantity` da API pública, dos contratos partilhados e da apresentação mobile; os endpoints autenticados do vendedor continuam a mostrar os valores do próprio inventário.
- O teste de projecção pública cobre `featured` e detalhe de vendedor. A instalação local com `pnpm.cmd install --frozen-lockfile --store-dir node_modules/.pnpm-store` concluiu sem alterar o lockfile. A validação local mais recente está registada no final deste documento.

## Backlog priorizado

### P0 — bloqueios de segurança antes de piloto

| Tarefa                                                                     | Dependências                                                     | Risco                                                                | Critério de aceitação                                                                                                              |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Integrar e validar fornecedor SMS/OTP escolhido                            | Decisão/contrato com fornecedor, credenciais de teste            | OTP não chega ao utilizador; não activar fallback que revele códigos | Testes de adapter, callbacks tratados com segurança e nenhum código em respostas/logs de produção                                  |
| Rever todos os endpoints privados por RBAC, ownership e abuso              | Inventário de endpoints/módulos                                  | IDOR ou operações indevidas em módulos futuros                       | Testes negativos por papel e utilizador em cada recurso privado; rate limit partilhado entre instâncias antes de exposição pública |
| Implementar criação e leitura de encomenda transaccional                   | Definição de regras de transporte/taxas e DTOs; reserva de stock | Overselling, cálculo incompleto, acesso a encomenda alheia           | Persistência, snapshot de preço/morada, idempotência, reservas atómicas, ownership e testes de concorrência PostgreSQL             |
| Confirmar que quantidades internas de stock não saem em endpoints públicos | Configuração futura de visibilidade                              | Exposição comercial do stock                                         | Respostas públicas omitem contagens exactas; testes de contrato/API passam                                                         |

### P1 — funcionalidades necessárias para beta

| Tarefa                                                                | Dependências                                            | Risco                                                          | Critério de aceitação                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Completar gestão de vendedor e estafeta, incluindo rejeição/suspensão | Estados comerciais aprovados e APIs administrativas     | Contas aprovadas indevidamente ou difíceis de revogar          | Transições auditadas, RBAC administrativo e testes de acesso                     |
| Completar jornada do cliente e vendedor no mobile e operações admin   | APIs reais, estado de encomendas e contratos            | UI apresentar acções que API ainda não suporta                 | Fluxos ligados à API, com loading/erro/vazio/offline e testes de integração      |
| Implementar atribuição, recolha, entrega, prova e localização         | Área piloto, fornecedor de mapas/rotas e requisitos GPL | ETA/transporte não fiáveis ou recolha excessiva de localização | Estados autorizados, prova persistida, histórico mínimo e testes de ownership    |
| Adicionar testes de integração PostgreSQL e E2E dos fluxos críticos   | API transaccional e ambiente de teste isolado           | Mocks não detectarem anomalias de concorrência                 | CI testa autorização, concorrência, idempotência e migrações em base descartável |

### P2 — preparação operacional

| Tarefa                                                             | Dependências                                     | Risco                                                     | Critério de aceitação                                       |
| ------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------------- | ----------------------------------------------------------- |
| Observabilidade, alertas, logs estruturados e política de retenção | Escolha de fornecedor e classificação de dados   | Exposição de dados pessoais ou incidentes sem diagnóstico | Redacção de segredos/PII, health checks e alertas validados |
| Backups, recuperação e staging                                     | Infraestrutura aprovada, responsável operacional | Perda de dados ou deploy sem rollback                     | Restauro testado, rollback documentado e staging validado   |
| Definir áreas, tarifas, política de cancelamento e liquidação      | Aprovação comercial/legal                        | Valores inventados ou operações GPL não conformes         | Decisões registadas antes de activar checkout/logística     |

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

## Continuação mobile e referência Figma

- O mobile aceita `EXPO_PUBLIC_API_BASE_URL`, mantém os endereços de simulador como fallback apenas em desenvolvimento e exige HTTPS fora desse ambiente.
- A validação de preços no mobile compara a representação decimal como texto e não converte dinheiro para `number`.
- Foi criada a estrutura `docs/figma-reference/` para screenshots, especificações e assets; foi recebido um screenshot legível do ecrã de criação de conta.
- Foi recebido localmente o ficheiro `Gás Express Angola — Product UI_UX (1).fig`. O arquivo inclui miniatura geral e dois PNGs originais, extraídos sem alterações para `docs/figma-reference/assets/`: fotografia de botija (1536 × 1024) e imagem textual “Completar experiências Gás Express” (396 × 512), que descreve 37 ecrãs móveis, 20 painéis de Operações, 7 pontos de partida e 64 ecrãs adicionais. Essa imagem descreve âmbito funcional, não os componentes visuais dos ecrãs.
- O screenshot `docs/figma-reference/screenshots/cria-a-tua-conta.png` mede 390 × 904 px e documenta a composição inicial de criação de conta. A tela mobile foi implementada em `apps/mobile/app/index.tsx`, reutilizando os endpoints OTP existentes. A hierarquia, textos, campos, botões e cores principais foram transcritos do screenshot; a ilustração foi recriada com Views nativas porque não existe asset isolado dessa ilustração. A comparação final com a renderização no dispositivo ainda está pendente.
- O screenshot `docs/figma-reference/screenshots/confirma-o-numero.png` mede 390 × 904 px e documenta o estado de confirmação OTP: voltar, telefone mascarado, código de demonstração, cooldown e aviso, CTA fixa. A interface mobile reutiliza o endpoint OTP e o cooldown actual de 60 segundos da API; o código só aparece se a API o devolver em desenvolvimento. Em produção o utilizador introduz o OTP recebido. A comparação no dispositivo e o teste real do fornecedor SMS continuam pendentes.
- O screenshot `docs/figma-reference/screenshots/onde-entregamos.png` mede 390 × 904 px e documenta captura de município/bairro, referência da morada, ponto GPS e opção manual. Não foi implementado: a API não tem entidade nem endpoints de moradas de cliente ou captura geográfica; `OrderLocationSnapshot` só guarda endereço/coordenadas ligados a uma encomenda, e encomendas continuam indisponíveis. “Luanda · Talatona” e “Rua 4 · Portão azul” são conteúdo demonstrativo, não dados reais. Antes do fluxo, definir persistência/ownership da morada, número de moradas por cliente e origem de coordenadas/mapa.
- A leitura anterior identificou `17:262` como “Completar experiências Gás Express”, com 850 × 1100 px. O canvas local usa o formato binário `fig-kiwi`; não foi possível inspeccionar a árvore de nós, variantes, tokens ou ligações com as ferramentas disponíveis. Não foram feitas novas chamadas Figma após a resposta de limite Starter.
- Para comparar e concluir o fluxo, ainda faltam especificações Dev Mode e screenshot dos estados OTP, e o screenshot da página inicial do Marketplace. Não foi possível validar a renderização no dispositivo nesta sessão.
- Validação desta implementação mobile: ESLint local passou; `tsc --noEmit` passou; Prettier e `git diff --check` passaram. O workspace mobile não define script de testes. O build Expo Android não foi repetido porque o pnpm já foi bloqueado pela sandbox ao alterar a sua store local; a renderização final permanece pendente de validação autorizada.
- A referência local identifica os fluxos existentes e os fluxos funcionais sem ecrã completo; essa lista não é uma interpretação visual do frame.
- Validação local anterior em 29/12/2026: Prisma Client gerado sem ligação a base de dados; 6 suites/26 testes da API; typecheck e build da API/Admin; typecheck/build TypeScript mobile.
- Validação desta continuação: dependências de lint instaladas com `pnpm.cmd` e store local; instalação congelada passou. ESLint flat config (ESLint 9.39.5, typescript-eslint 8.77.0 e plugin Next 15.5.31) passou nas quatro workspaces; Prettier passou nos ficheiros alterados; 3 suites/31 testes focados de ownership, stock público e guards admin; typecheck/build API; typecheck Admin; build de produção Admin passou com `next build --no-lint`, após o ESLint separado passar nas quatro workspaces; typecheck mobile; `git diff --check` passou.
- O build Expo Android (`expo export --platform android`) não foi concluído: a sandbox bloqueou escrita em `C:\Users\Utilizador\.expo\state.json`. Não foi repetida a operação; é necessário permitir esse caminho na política da sandbox para validar o export.
- O ESLint instalado é 9.39.5, já marcado como sem suporte pelo registry; mantido nesta alteração para evitar uma migração major incompatível não validada com Next.js 15.5.
