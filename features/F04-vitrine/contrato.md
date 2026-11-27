# F04 — Contrato

## Pré-requisitos de ambiente

- Stack de pé; participante logado; organizador A com um evento publicado.

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | Draft fora da vitrine, publicado dentro | `GET /` não lista o draft; lista o publicado com preço/vagas certos |
| 2 | Esgotado mostra a mensagem exata | Lotação 1, já vendida → página de compra mostra "Ingressos esgotados" |
| 3 | "Meus ingressos" mostra evento+status+código | Comprar, conferir os três campos na página |
| 4 | Cancelamento reflete na vitrine e em "Meus ingressos" | Cancelar o evento, em até 10s some da vitrine e o ingresso aparece estornado/cancelado |
| 5 | Organizador não acessa "Meus ingressos" | Logado como organizador, `GET /me/tickets` → 403 — testado aqui (`me-purchases.e2e-spec.ts`, "C5 [cross]"), não em F01: o guard (`ParticipantGuard`) é de F01 (wave 1), mas a rota só existe a partir desta feature (wave 5) |

## Mapeamento critério → item

| Critério | Item(ns) |
|---|---|
| F04.C1 **[cross]** | 1 |
| F04.C2 **[cross]** | 2 |
| F04.C3 **[cross]** | 3 |
| F04.C4 **[cross]** | 4 |
| F01.C3 **[cross]** | 5 |
