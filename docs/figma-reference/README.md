# Referência visual local

Ficheiro oficial: [Gás Express Angola — Product UI/UX](https://www.figma.com/design/pSkys14U2uOl8ppqTZq3lc/G%C3%A1s-Express-Angola-%E2%80%94-Product-UI_UX)

Frame prioritário já identificado: `17:262`, com `850 × 1100 px`. A quota Starter bloqueou a leitura do contexto visual; não fazer novas chamadas MCP enquanto o bloqueio persistir.

## Recursos recebidos

Foi fornecido o ficheiro local `Gás Express Angola — Product UI_UX (1).fig`. O arquivo inclui o canvas Figma, metadados, uma miniatura geral de 400 × 395 px e dois PNGs originais, extraídos sem alterações para `assets/`:

- `08cd7227cbb805ae86ee5a8a7a37d2458d6bc5a4.png` — fotografia de uma botija, 1536 × 1024 px.
- `638ec9fc3515c0d2ff0f2ad53865955b333977eb.png` — imagem textual “Completar experiências Gás Express”, 396 × 512 px, com âmbito e percursos funcionais.
- `screenshots/cria-a-tua-conta.png` — screenshot fornecido localmente, 390 × 904 px, do ecrã de criação de conta.
- `screenshots/confirma-o-numero.png` — screenshot fornecido localmente, 390 × 904 px, do estado de confirmação OTP.
- `screenshots/onde-entregamos.png` — screenshot fornecido localmente, 390 × 904 px, do ecrã de captura de morada e ponto GPS.

A imagem textual refere 37 ecrãs móveis, 20 painéis de Operações, 7 pontos de partida existentes e 64 ecrãs editáveis adicionais. Também identifica percursos de cliente, vendedor, estafeta e administração e avisa que os protótipos usam dados fictícios. Isto esclarece âmbito funcional, mas não é uma especificação visual dos ecrãs.

Os screenshots permitem implementar as composições de criação de conta e confirmação OTP. O ecrã OTP documenta o cabeçalho com voltar, telefone mascarado, código de demonstração, aviso de reenvio/cooldown e CTA fixa. O novo ecrã “Onde entregamos?” mostra mapa ilustrativo de Luanda, município/bairro, referência da morada, captura GPS e opção de indicação manual. A API actual ainda não disponibiliza recurso/endpoints de moradas de cliente nem captura de localização; o schema só guarda coordenadas/endereço num snapshot de encomenda, e a criação de encomendas continua indisponível. Não usar os textos de exemplo do screenshot como dados reais nem simular gravação. Antes de implementar este fluxo são necessários contrato de persistência/ownership da morada e decisão sobre captura de coordenadas e mapa. Não há especificações Dev Mode com medidas exactas ou comportamento adicional. O canvas está serializado no formato binário `fig-kiwi`; o ambiente actual não disponibiliza um leitor Figma local para inspeccionar a árvore de nós, tokens, variantes ou ligações. A miniatura só permite ver a composição geral. Ainda faltam o screenshot da página inicial do Marketplace e referências visuais legíveis dos restantes ecrãs prioritários.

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

| Área                                              | Implementação actual                                                       | Recursos necessários para comparação                                                                |
| ------------------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Mobile — registo e confirmação OTP                | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshots de registo e OTP recebidos; faltam medidas exactas/Dev Mode e validação no dispositivo  |
| Mobile — captura de morada                        | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshot recebido; faltam API com ownership, política de localização/mapa e confirmação da morada |
| Mobile — marketplace e separadores do cliente     | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshot e especificações por estado/ecrã                                                         |
| Mobile — candidatura e gestão básica do vendedor  | [`apps/mobile/app/index.tsx`](../../apps/mobile/app/index.tsx)             | Screenshot, variantes e estados de aprovação/stock                                                  |
| Administração — login, visão geral e candidaturas | [`apps/admin/app/page.tsx`](../../apps/admin/app/page.tsx)                 | Screenshot desktop/mobile e estados de sessão/API                                                   |
| Administração — catálogo                          | [`apps/admin/app/catalog/page.tsx`](../../apps/admin/app/catalog/page.tsx) | Screenshot e estados de listagem/edição                                                             |

Esta lista identifica superfícies existentes no código; não afirma que correspondam ao frame `17:262`. Não implementar alterações visuais para ecrãs sem referências correspondentes.

## Fluxos funcionais ainda sem ecrã completo

Estes itens vêm do backlog funcional existente, não de uma interpretação visual do Figma:

- Cliente — encomendas, checkout, pagamentos e acompanhamento. O separador actual de pedidos é informativo; as rotas de encomendas ainda respondem `501`.
- Vendedor — gestão de encomendas e indicadores comerciais, além do onboarding, catálogo/preços e stock básicos existentes.
- Estafeta — onboarding, disponibilidade, entregas atribuídas, recolha/entrega, prova e tracking.
- Administração — gestão de clientes e estafetas, operações de encomendas/pagamentos, relatórios e auditoria. A navegação actual assinala parte destas áreas como bloqueada ou em preparação.

Antes de desenhar estes fluxos, confirmar contratos de API e receber os respectivos exports Figma. Não criar ecrãs demonstrativos nem acções sem suporte funcional.
