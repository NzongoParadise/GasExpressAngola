# Regras financeiras

Transporte: `T = max(T_min, T0 + D_km * Tk)`.

Taxa da aplicação: `CA = G * C / 100`.

Retenção do transporte: `RT = T * R / 100`.

Ganho do motoqueiro: `GM = T - RT`.

Total do cliente: `P = G + T + CA`.

Todos os cálculos usam `Decimal` no backend e `NUMERIC` na base de dados. Valores e percentagens aplicados devem ficar congelados em cada encomenda.
