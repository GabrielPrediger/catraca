# F06 — Contrato

## Pré-requisitos de ambiente

- Stack de pé; organizador A com evento publicado e ingressos em estados variados (confirmado,
  pendente, um com check-in já feito).

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | As cinco mensagens de check-in, na ordem certa | Testar cada situação de R10 isoladamente |
| 2 | Check-in só libera ingresso confirmado e não usado | Ver item 1 (situações 3, 4, 5 cobrem isso) |
| 3 | Painel bate com o estado real | Montar cenário conhecido, conferir os seis números |
| 4 | Cancelamento aparece no check-in e no painel | Depois de cancelar, check-in de um código do evento → "Evento cancelado"; painel mostra estornados |
| 5 | Isolamento entre organizadores | B não acessa painel/check-in de evento de A |
| 6 | Dois check-ins simultâneos do mesmo código não liberam duas entradas | Disparar `checkin()` duas vezes em paralelo pro mesmo código confirmado → exatamente uma "Entrada liberada" e uma "Ingresso já utilizado" (achado da avaliação independente; corrigido com `SELECT ... FOR UPDATE` no ingresso, mesma classe de problema que R07 resolve para vagas) |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F06.C1 | 1 |
| F06.C2 **[cross]** | 2 |
| F06.C3 | 3 |
| F06.C4 **[cross]** | 4 |
| F06.C5 **[cross]** | 5 |
| F06.C6 (sem critério de aceite formal no PRD — achado da avaliação independente) | 6 |
