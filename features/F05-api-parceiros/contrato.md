# F05 — Contrato

## Pré-requisitos de ambiente

- Stack de pé; `$API`, `$KEY` (`PARTNER_API_KEY` do `.env`); evento publicado de organizador A.

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | As três rotas seguem o contrato fixo | Exercitar cada uma conforme o enunciado, conferir campo a campo |
| 2 | 401 sem/errada chave | As três rotas, sem header e com `X-Api-Key: errada` |
| 3 | `GET /events` só lista à venda | Draft/cancelado não aparecem; publicado aparece com `availableSeats` certo |
| 4 | Compra pela API disputa vaga com a vitrine | Lotação 1: comprar pela vitrine, depois pela API → `sold_out` (e vice-versa) |
| 5 | 404 em evento cancelado | Depois do cancelamento, `POST /purchases` → `event_not_available` |
| 6 | 422 em corpo inválido, 404 em ticket inexistente | `cardNumber` curto → `invalid_request`; `GET /tickets/id-que-nao-existe` → `ticket_not_found` |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F05.C1 | 1, 6 |
| F05.C2 | 2 |
| F05.C3 **[cross]** | 3 |
| F05.C4 **[cross]** | 4 |
| F05.C5 **[cross]** | 5 |

## Nota (achado da avaliação independente)

O `PartnerExceptionFilter` distingue `HttpException` (erros esperados de validação/autorização,
viram `422`/`401` conforme o contrato) de qualquer exceção verdadeiramente não tratada (ex.: banco
fora do ar) — essas últimas viram `500 {"error":"internal_error"}`, fora do contrato fixo (que não
define nenhum corpo para esse caso), mas logadas e não mascaradas como `422`.
