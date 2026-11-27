# F03 — Contrato

## Pré-requisitos de ambiente

- Stack de pé, modo padrão do gateway (sem `GATEWAY_FAST_MODE`). Um evento publicado com lotação
  conhecida, criado via F02.

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | Vagas batem com a fórmula | Criar evento lotação 2, comprar 1 → `vagasDisponiveis` dá 1 |
| 2 | Compra nasce pendente e responde rápido | `comprar()` retorna em < 1s com `status: PENDING` |
| 3 | Sold-out é recusado sem gravar nada | Lotação 1, 2ª compra → erro `sold_out`, contagem de `Ticket` não muda |
| 4 | **Carga**: 30 chamadas simultâneas, lotação 5 → exatamente 5 sucesso e 25 `sold_out` | Rodar 5x seguidas em eventos novos; todas as rodadas batem exatamente 5/25 |
| 5 | Cartão 0001 confirma, 0002 recusa (liberando vaga) | Esperar o `setTimeout`, checar `status` final e `vagasDisponiveis` depois da recusa |
| 6 | Código nunca repete, nem com cancelado no meio | Gerar 50 tickets simultâneos em teste (`test/purchase.e2e-spec.ts`, "C6"), nenhum `code` duplicado — 50, não um número maior, porque o que está em jogo é a lógica de deduplicação (`SELECT` de existência + retry) sob concorrência real, não o espaço amostral do gerador em si; 50 já força colisões de timing plausíveis no teste de carga |
| 7 | Preço gravado é o vigente na hora da compra | Comprar, mudar `priceCents` do evento, comprar de novo — dois `priceCentsAtPurchase` diferentes |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F03.C1 | 1 |
| F03.C2 | 2 |
| F03.C3 | 3 |
| F03.C4 **[cross]** | 4 |
| F03.C5 | 5 |
| F03.C6 | 6 |
| F03.C7 | 7 |
