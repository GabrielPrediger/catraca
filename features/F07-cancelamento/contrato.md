# F07 — Contrato

## Pré-requisitos de ambiente

- Stack de pé; um evento publicado com um ingresso pendente e um confirmado.

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | Cancelar evento publicado funciona; draft não tem a ação | `POST /events/:id/cancel` num draft → 422; num publicado → 200 |
| 2 | Liquidação em até 10s | Confirmado vira `REFUNDED`, pendente vira `CANCELLED`, checado em até 10s depois do cancelamento |
| 3 | Resposta tardia do gateway não reabre o status | Cartão final 0003 (30-40s), cancelar aos 5s, esperar até 45s, ticket continua `CANCELLED` |
| 4 | Irreversibilidade | `PATCH`/`POST publish` num evento cancelado → 422 |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F07.C1 | 1, 4 |
| F07.C2 | 2 |
| F07.C3 | 3 |
| F07.C4 **[cross]** | verificado de fato nos contratos de F04 (C4), F05 (C5) e F06 (C4), que exercitam o efeito nas três superfícies |
