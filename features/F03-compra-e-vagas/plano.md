# F03 — Plano

1. Schema SQL (`backend/src/db/schema.sql`): tabela `tickets`, com `status`/`channel` como
   `CHECK (... IN (...))` em vez de enum nativo do banco (ver `docs/decisoes/sem-prisma.md`).
2. `GatewayModule`: `simularResposta(ticketId, cardNumber)` — decide aprovado/atraso pelo final do
   cartão, agenda `setTimeout`.
3. `PurchaseModule`/`PurchaseService`: `comprar()` com a transação `SELECT ... FOR UPDATE` no
   evento, `aplicarRespostaDoGateway()` com a transação no ticket, `vagasOcupadas/vagasDisponiveis`,
   `listarPorParticipante`, `buscarPorCodigo`, `checkIn`, geração de código único.
4. Promover `EventsService.vagasOcupadas` (stub de F02) para delegar em `PurchaseService` — é a
   junção das duas specs que já estava prevista.
5. Testes automatizados: compra feliz, sem vaga (sold_out), aprovação/recusa do gateway, **teste de
   carga**: N requisições simultâneas (`Promise.all`) contra o mesmo evento com lotação pequena,
   checando que exatamente `capacity` ficam `PENDING`/`CONFIRMED` e o resto é rejeitado — rodado
   várias vezes no CI (gate), porque "passar uma vez não prova nada" (dica do próprio enunciado).
6. Repetir o teste de carga misturando chamadas que simulam vitrine e API (mesmo `channel`
   diferente) — é o `C4` cross-feature com F04/F05, testável aqui porque os três chamam o mesmo
   `PurchaseService` direto, sem precisar das rotas HTTP de F04/F05 ainda existirem.
