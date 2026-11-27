# F07 — Plano

1. `CancellationListener` (`@OnEvent('event.cancelled')`), registrado no `PurchaseModule`.
2. Transação de liquidação (`FOR UPDATE` nos tickets do evento, transições de status).
3. Teste: evento com 1 pendente + 1 confirmado, cancelar, checar os dois status finais em < 1s.
4. Teste de corrida: iniciar uma compra (fica pendente, gateway lento — cartão final 0003/0004),
   cancelar o evento *antes* da resposta do gateway chegar, esperar a resposta chegar depois, checar
   que o ticket continua `CANCELLED` (não virou `CONFIRMED`/`DECLINED`).
