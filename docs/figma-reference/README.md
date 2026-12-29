# Referência visual local

Ficheiro oficial: [Gás Express Angola — Product UI/UX](https://www.figma.com/design/pSkys14U2uOl8ppqTZq3lc/G%C3%A1s-Express-Angola-%E2%80%94-Product-UI_UX)

Frame prioritário já identificado: `17:262`, com `850 × 1100 px`. A quota Starter bloqueou a leitura do contexto visual; não fazer novas chamadas MCP enquanto o bloqueio persistir.

## Recursos recebidos

Actualmente não existem screenshots, exports, assets nem especificações Dev Mode nesta pasta. As dimensões do frame, por si só, não permitem inferir os componentes, tokens visuais, variantes ou comportamento.

## Organização dos recursos

Guardar os exports originais sem os redesenhar ou substituir:

```text
docs/figma-reference/
  README.md
  screenshots/
    <node-id>.png
  specs/
    <node-id>.md
  assets/
    <asset-original>.<ext>
```

Para cada ecrã, a especificação local deve registar viewport, hierarquia e texto visível, cores, tipografia, espaçamentos, dimensões, raios, sombras, estados, variantes, interacções e breakpoints. Marcar como desconhecidos os valores que não constem do export.

## Ecrãs existentes a comparar

| Área                                                            | Implementação actual                                                       | Recursos necessários para comparação               |
| --------------------------------------------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------- |
| Mobile — autenticação OTP, marketplace e separadores do cliente | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshot e especificações por estado/ecrã        |
| Mobile — candidatura e gestão básica do vendedor                | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshot, variantes e estados de aprovação/stock |
| Administração — login, visão geral e candidaturas               | [`apps/admin/app/page.tsx`](../../apps/admin/app/page.tsx)                 | Screenshot desktop/mobile e estados de sessão/API  |
| Administração — catálogo                                        | [`apps/admin/app/catalog/page.tsx`](../../apps/admin/app/catalog/page.tsx) | Screenshot e estados de listagem/edição            |

Esta lista identifica superfícies existentes no código; não afirma que correspondam ao frame `17:262`. Não implementar alterações visuais até os exports correspondentes estarem disponíveis.

## Fluxos funcionais ainda sem ecrã completo

Estes itens vêm do backlog funcional existente, não de uma interpretação visual do Figma:

- Cliente — encomendas, checkout, pagamentos e acompanhamento. O separador actual de pedidos é informativo; as rotas de encomendas ainda respondem `501`.
- Vendedor — gestão de encomendas e indicadores comerciais, além do onboarding, catálogo/preços e stock básicos existentes.
- Estafeta — onboarding, disponibilidade, entregas atribuídas, recolha/entrega, prova e tracking.
- Administração — gestão de clientes e estafetas, operações de encomendas/pagamentos, relatórios e auditoria. A navegação actual assinala parte destas áreas como bloqueada ou em preparação.

Antes de desenhar estes fluxos, confirmar contratos de API e receber os respectivos exports Figma. Não criar ecrãs demonstrativos nem acções sem suporte funcional.
