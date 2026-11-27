# F02 — Contrato

## Pré-requisitos de ambiente

- Stack de pé, logado como organizador A (`$TOKEN_A`) e organizador B (`$TOKEN_B`) — via
  `POST /auth/login` da seed.

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | Data no passado é rejeitada | `POST /events` com `startsAt` ontem → 400; mesmo em `PATCH /events/:id` |
| 2 | Rascunho fica fora da vitrine/API | `POST /events` sem publicar → não aparece em `GET /vitrine/events` nem em `GET /api/partner/events` |
| 3 | Publicar expõe o evento | `POST /events/:id/publish` → aparece nas duas listagens acima |
| 4 | Reduzir lotação abaixo de ocupadas é rejeitado | Com N vagas ocupadas, `PATCH /events/:id` com `capacity < N` → 422; `capacity > N` → 200 |
| 5 | Preço novo não afeta compra antiga | Mudar `priceCents`, conferir que um `Ticket` já existente mantém `priceCentsAtPurchase` antigo |
| 6 | URL de gestão isolada por organizador | B autenticado faz `GET /events/:idDoEventoDeA` → 404; a página `/organizador/eventos/:id` no front, idem |
| 7 | Cancelamento é irreversível | Depois de `POST /events/:id/cancel`, `PATCH /events/:id` → 422; tentar publicar de novo → 422 |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F02.C1 | 1 |
| F02.C2 | 2, 3 |
| F02.C3 | 4 |
| F02.C4 | 5 |
| F02.C5 | 6 (URL própria) |
| F02.C6 **[cross]** | 6 |
| F07.C1 (cobre aqui a metade "evento" da regra) | 7 |

## Convenção de status code (API interna)

O enunciado só fixa os códigos da **API de parceiros**; aqui a escolha é nossa, mas consistente:
400 para entrada mal-formada ou que viola uma validação de forma (`class-validator`, antes de
qualquer lógica de negócio rodar — ex.: data no passado, campo faltando); 422 para um pedido bem
formado que viola uma regra de negócio sobre o ESTADO atual do recurso (ex.: lotação abaixo das
vagas ocupadas, editar/publicar evento já cancelado). Essa é a mesma distinção, em código, entre o
`ValidationPipe` global (400) e as exceções lançadas dentro de `EventsService` (422).
