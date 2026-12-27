# Regras financeiras

Este documento regista as fórmulas de cálculo, não aprova tarifas comerciais. Os valores de transporte, comissão e retenção devem vir de configuração de negócio validada e ficar congelados no snapshot de cada encomenda.

## Fórmulas

- Transporte: `T = max(T_min, T0 + D_km * Tk)`.
- Taxa da aplicação: `CA = G * C / 100`.
- Retenção do transporte: `RT = T * R / 100`.
- Ganho do estafeta: `GM = T - RT`.
- Total do cliente: `P = G + T + CA`.

Onde:
- `G`: subtotal dos produtos em Kz.
- `D_km`: distância tarifável em quilómetros.
- `T_min`: transporte mínimo.
- `T0`: componente base do transporte.
- `Tk`: tarifa por quilómetro.
- `C`: comissão da aplicação em percentagem.
- `R`: retenção sobre o transporte em percentagem.

## Implementação

A API disponibiliza `FinancialCalculatorService`, que recebe todos os parâmetros comerciais explicitamente como strings decimais e usa `Prisma.Decimal`. A API rejeita números JavaScript para impedir que valores monetários entrem por aritmética binária de ponto flutuante.

A calculadora não define valores padrão nem arredonda silenciosamente os resultados. A política de arredondamento, a precisão fiscal e os valores de tarifas/comissões precisam de aprovação contabilística/comercial antes de serem usados em encomendas reais.

Todos os valores e percentagens efectivamente aplicados devem ser guardados como snapshot imutável na encomenda. A calculadora está coberta por testes unitários para a fórmula de transporte, comissão, retenção e validação de entradas.

## Estado

A calculadora está implementada e testada como serviço isolado. Ainda não está ligada ao checkout nem a criação de encomendas; essa integração só deve ocorrer depois de autenticação, reserva de stock transaccional, snapshot financeiro e decisões comerciais aprovadas.
