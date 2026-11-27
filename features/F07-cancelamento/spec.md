# F07 — Cancelamento de Evento — Spec

## Decisões técnicas

- `EventsService.cancel()` (F02) só muda `Event.status` e emite `event.cancelled`. Quem escuta é
  `CancellationListener`, registrado no `PurchaseModule` (depende de F03, por isso esta feature só
  entra depois dela).
- Ao receber `event.cancelled`, o listener roda **uma única transação** que:
  1. Pega todos os `Ticket` do evento com `status IN (PENDING, CONFIRMED)`, com `FOR UPDATE`
     (mesma técnica de lock de linha de F03, agora nas linhas de `Ticket`).
  2. `PENDING → CANCELLED`, `CONFIRMED → REFUNDED`.
  3. Comita.
- Isso cobre o "em até 10s" com folga — roda de forma síncrona ao evento, tipicamente em
  milissegundos; os 10s do enunciado são a margem de tolerância do avaliador, não uma meta de
  implementação.
- A trava contra resposta tardia do gateway (F03.C5 / F07.C3) **não precisa de código novo aqui**:
  já está em `aplicarRespostaDoGateway` (F03), que só age se o ticket ainda estiver `PENDING`. Uma
  vez que o cancelamento virou o ticket em `CANCELLED`/`REFUNDED`, a condição falha e a resposta do
  gateway é descartada. F07 só precisa *não* reabrir esse status depois.
- Irreversibilidade (R11, metade "evento"): já garantida em F02 (`update`/`publish` rejeitam
  `status === CANCELLED`). F07 não duplica essa checagem, só confia no contrato de F02.

## Contratos internos

- Evento de domínio `event.cancelled` (de F02) é o único gatilho. Nenhuma outra feature dispara
  diretamente a liquidação dos tickets.
