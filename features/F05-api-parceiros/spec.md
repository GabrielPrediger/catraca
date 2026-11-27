# F05 — API de Parceiros — Spec

## Decisões técnicas

- `PartnerApiKeyGuard`: compara o header `X-Api-Key` com `process.env.PARTNER_API_KEY` (comparação
  em tempo constante, `crypto.timingSafeEqual`). Sem chave ou chave errada → 401
  `{"error":"unauthorized"}`, antes de qualquer outra validação.
- Três rotas, contrato fixo e literal (nomes de campo, status HTTP e corpo de erro são os do
  enunciado, sem variação):
  - `GET /api/partner/events` → `EventsService.findSellable()` mapeado para
    `{ id, name, startsAt, priceCents, availableSeats }`.
  - `POST /api/partner/events/:id/purchases` → valida corpo (e-mail, 16 dígitos no cartão) antes de
    tocar o banco (422 `invalid_request`); evento inexistente/draft/cancelado (404
    `event_not_available`); delega em `PurchaseService.comprar({ channel: 'PARTNER',
    participantId: null })`; sem vaga → 409 `sold_out`. Responde 202 com
    `{ ticketId, code, status: "pending" }`.
  - `GET /api/partner/tickets/:id` → ticket inexistente → 404 `ticket_not_found`; existente →
    `{ ticketId, code, eventId, status, checkedIn }`.
- Ordem de validação da compra é a do próprio enunciado: chave → corpo → existência do evento →
  vaga. Implementada como uma cadeia de checagens sequenciais no controller, não um guard por
  validação, pra manter a ordem óbvia de ler.
- **Arquivos tocados:** só `backend/src/partner/**` (controller + dto + guard próprios) — nenhum
  arquivo compartilhado com F04/F06 além de *ler* (nunca escrever) `EventsService` e
  `PurchaseService`, que já existem prontos desde a wave 4.

## Contratos internos

- Não provê nada para outras features.
