# F02 — Plano

1. Schema SQL (`backend/src/db/schema.sql`): tabela `events`, `status` como
   `CHECK (... IN (...))` em vez de enum nativo (ver `docs/decisoes/sem-prisma.md`).
2. `EventsModule`: `EventsService` (create, update, publish, cancel, findSellable, findOwned,
   assertOwnership) e `EventsController` (`POST /events`, `PATCH /events/:id`, `POST
   /events/:id/publish`, `POST /events/:id/cancel`, `GET /events/:id` — todas atrás de
   `OrganizerGuard` exceto onde dito), mais `GET /vitrine/events` (pública, só sellable).
3. Emissão do evento interno `event.cancelled` no cancelamento (consumido por F07 — módulo
   registrado depois, na wave 4).
4. Frontend: páginas `/organizador` (lista dos próprios eventos), `/organizador/eventos/novo`,
   `/organizador/eventos/:id` (editar/publicar/cancelar — o painel e o check-in entram na página na
   wave 5, por F06).
5. Testes: data passada rejeitada, reduzir lotação abaixo de ocupadas rejeitado (com stub de
   vagas ocupadas vindo de F03 já implementado, já que F02 é implementada depois de F01 mas *antes*
   de F03 ser mergeada — ver nota abaixo), organizador não acessa evento de outro.

> Nota de sequenciamento: a validação de R03 (lotação vs. vagas ocupadas) é escrita em F02 mas só
> fica funcional de verdade depois que F03 existe. Até lá, `vagasOcupadas()` é um método da própria
> `EventsService` que conta diretamente da tabela `Ticket` (que ainda não tem writer nenhum) — ela é
> só promovida para `PurchaseService.vagasOcupadas()` quando F03 entra, sem mudar a assinatura que
> `EventsService` consome. É a interface (contrato) que as duas specs já fixam antes de qualquer uma
> ser codada.
