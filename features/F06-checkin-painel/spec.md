# F06 — Check-in e Painel — Spec

## Decisões técnicas

- `POST /events/:id/checkin` (`OrganizerGuard` + `assertOwnership`), corpo `{ code }`. A ordem de
  checagem segue literalmente a lista de prioridade de R10, implementada como uma cadeia de `if`
  sequenciais (nunca um `switch` que possa reordenar sem querer):
  1. `código inexistente OU de outro evento` → "Ingresso inválido para este evento"
  2. `evento cancelado` → "Evento cancelado"
  3. `ingresso não confirmado` → "Ingresso não confirmado"
  4. `já usado` → "Ingresso já utilizado"
  5. senão → marca `checkedIn = true`, `checkedInAt = now()`, "Entrada liberada"
- `GET /events/:id/painel` (`OrganizerGuard` + `assertOwnership`) — seis números calculados direto
  do `PurchaseService`/`Ticket`, sempre on the fly (mesmo raciocínio de R05 em F03: sem contador
  cacheado):
  `confirmados = count(status=CONFIRMED)`, `pendentes = count(status=PENDING)`,
  `checkins = count(checkedIn=true)` — **independente do status atual**, não só dos confirmados:
  o enunciado é explícito que "ter passado pelo check-in não é um status: é uma informação à
  parte", então um ingresso que foi check-in e depois teve o evento cancelado (virando
  "estornado") continua contando aqui — o check-in já aconteceu e é um fato irreversível —,
  `vagasDisponiveis` (de F03), `receita = sum(priceCentsAtPurchase where status=CONFIRMED)`,
  `estornados = count(status=REFUNDED)`.
- Frontend: a página `/organizador/eventos/:id` (criada em F02) ganha duas seções novas nesta wave —
  painel (números) e o formulário de check-in (campo de código + mensagem de resultado).
- **Arquivos tocados:** `backend/src/checkin/**` (novo módulo, só lê `PurchaseService.checkin()` e
  `.painel()`, já existentes desde a wave 3 — não precisa tocar `purchase.service.ts`) +
  `frontend/src/components/PainelECheckin.tsx` (componente novo) + uma edição mínima (import +
  uma linha de uso condicional) em `frontend/src/app/organizador/eventos/[id]/page.tsx` — a edição
  é a única linha que toca um arquivo "da wave 2", mas como F04/F05 não tocam esse mesmo arquivo,
  não há conflito de merge entre as três branches da wave 5.

## Contratos internos

- Não provê nada para outras features.
