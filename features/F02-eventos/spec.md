# F02 — Eventos e Gestão — Spec

## Decisões técnicas

- Tabela `events` (SQL puro, ver `docs/decisoes/sem-prisma.md`): `id`, `organizer_id` (FK
  `users`), `name`, `starts_at` (timestamptz), `location`, `capacity` (int ≥ 1, `CHECK`),
  `price_cents` (int > 0, `CHECK`), `status` (`CHECK IN ('DRAFT','PUBLISHED','CANCELLED')`),
  `cancelled_at` (nullable), `created_at`, `updated_at`.
- Validação de data futura (R01) acontece no service, comparando com `new Date()` no momento da
  chamada — tanto em `create` quanto em `update`.
- R03 (lotação não pode ficar menor que vagas ocupadas): o service recalcula vagas ocupadas (via
  `PurchaseService.vagasOcupadas(eventId)`, de F03) antes de aceitar uma redução de `capacity`. Isso
  é uma dependência direta de F02 em F03 — por isso F03 entra na wave seguinte, antes de qualquer
  feature que dependa de F02 "completo".
- Mudança de preço (R03): como o preço vigente é copiado para `Ticket.priceCentsAtPurchase` no
  momento da compra (decisão de F03), mudar `Event.priceCents` nunca precisa tocar ingressos já
  emitidos — não há necessidade de histórico de preço, só o valor atual em `Event`.
- URL de gestão (R04): `/organizador/eventos/:id`, protegida por `OrganizerGuard` +
  checagem de posse (`event.organizerId === req.user.id`), tanto na rota da API quanto na página do
  Next.js (a página chama a API, que é quem decide: 404 se não for dono, nunca "soft 200 com dado
  vazio" que vazasse a existência do evento).
- Cancelamento (R11) é só o *gatilho* aqui: este service marca `status = CANCELLED` e dispara (via
  um `EventEmitter` interno do Nest) o evento `event.cancelled`, que quem escuta é o módulo de F07.
  F02 não sabe nada sobre ingressos.

## Contratos internos

- `EventsService.findSellable()`: eventos `PUBLISHED` (consumido por F04 e F05).
- `EventsService.assertOwnership(eventId, userId)`: lança 404 se o evento não existe ou não é do
  organizador (consumido por F06 e F07).
- Evento de domínio `event.cancelled` (payload `{ eventId }`), consumido por F07.
