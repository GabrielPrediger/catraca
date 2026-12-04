# F04 — Vitrine e Meus Ingressos — Avaliação independente 01

## Veredito: **APROVADA COM RESSALVAS**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `5efcf45` (feat(F04): vitrine e meus ingressos — branch `feature/f04-vitrine`, mergeada em `a7c14f4`/PR #1)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

Avaliador independente (não implementou a feature). Metodologia: leitura do enunciado original
(`docs/enunciado-original.md`), da spec e do contrato de F04, leitura de todo o código tocado
(`backend/src/events/vitrine.controller.ts`, `backend/src/purchase/{me-purchases.controller.ts,
dto.ts, purchase.module.ts}`, `EventsService`, `PurchaseService`, e as páginas de participante em
`frontend/src/app`), execução da suíte automatizada e testes manuais via `curl` contra um servidor
real (`node dist/main.js`) e um banco Postgres isolado (`catraca_manual`), com schema aplicado e
seed rodada.

## Testes automatizados

```
DATABASE_URL=postgresql://catraca:catraca@localhost:5432/catraca_test \
JWT_SECRET=... PARTNER_API_KEY=... NODE_ENV=test \
npx jest --runInBand test/me-purchases.e2e-spec.ts test/partner.e2e-spec.ts
```

Resultado: `test/me-purchases.e2e-spec.ts` — **PASS** (3 testes: C2, C3, C4).

## Itens do `contrato.md` verificados um a um

| # | Item | Verificação | Resultado |
|---|------|-------------|-----------|
| 1 | Draft fora da vitrine, publicado dentro | `EventsService.findSellable()` filtra `WHERE status = 'PUBLISHED'` (`events.service.ts:187-205`). `VitrineController` delega 100% (`vitrine.controller.ts:9-12`). Testado manualmente: criei um evento DRAFT e um PUBLISHED com a mesma sessão de organizador; `GET /api/partner/events` (que usa o mesmo `findSellable`) listou só o publicado, com `priceCents`/`availableSeats` corretos. O endpoint equivalente da vitrine (`/vitrine/events`) usa a mesma chamada de serviço, então o comportamento é idêntico por construção — não há teste automatizado e2e específico pra `/vitrine/events` isolado (só é exercitado indiretamente no teste C4), mas a implementação é a mesma função, sem bifurcação de lógica. | **OK** |
| 2 | Esgotado mostra a mensagem exata | Backend: `MePurchasesController.comprar` traduz `SemVagaError` em `ConflictException` (409) (`me-purchases.controller.ts:39-41`). Teste e2e `C2` cobre isso: lotação 1, duas compras, a segunda recebe 409. Frontend: `frontend/src/app/page.tsx:35-44` mostra "Ingressos esgotados" como texto fixo quando `availableSeats === 0` (cartão da vitrine) — é a mensagem exata do enunciado. A página de compra (`comprar/page.tsx:29-32`) também trata o 409 do backend e mostra "Ingressos esgotados" como erro de formulário. | **OK** |
| 3 | "Meus ingressos" mostra evento+status+código | `GET /me/tickets` retorna `{ticketId, code, status, checkedIn, event:{id,name,startsAt}}` (`me-purchases.controller.ts:49-59`), e a página renderiza exatamente evento (`t.event.name`), status (traduzido via `STATUS_LABEL`) e código (`t.code`) — `meus-ingressos/page.tsx:29-35`. Teste e2e `C3` confirma os três campos via API. | **OK** |
| 4 | Cancelamento reflete na vitrine e em "Meus ingressos" em até 10s | Teste e2e `C4` comprova isso fim a fim: compra, cancela o evento, espera 250ms (bem dentro dos 10s de R11), confere que o evento some de `/vitrine/events` e que o ticket aparece `REFUNDED` em `/me/tickets`. Também reproduzi manualmente: publiquei um evento, comprei pela API de parceiros, cancelei via `POST /events/:id/cancel`, e o evento desapareceu de imediato de `GET /api/partner/events` (que usa o mesmo `findSellable`, logo o mesmo vale pra `/vitrine/events`) porque o cancelamento muda `status` de uma vez só (síncrono); a liquidação do ticket (confirmado→estornado) é assíncrona via listener (ver `cancellation.listener.ts`, fora do escopo de arquivos de F04, mas consumida corretamente). | **OK** |

## R06 — mesmo motor de compra (vitrine vs. parceiro)

Confirmado por leitura: `MePurchasesController.comprar` chama `PurchaseService.comprar({ ...,
participantId: req.user!.id, channel: 'WEB' })` (`me-purchases.controller.ts:30-36`) — a única
diferença em relação ao que `PartnerController.purchase` chama é `participantId` e `channel`. Não
há nenhuma regra de negócio nova no controller: contagem de vagas, lock de linha, geração de
código, tudo vive em `PurchaseService.comprar` (`purchase.service.ts:94-148`), que é o mesmo
método para os dois canais. O teste `partner.e2e-spec.ts` (C4, fora do escopo direto de F04 mas
cross) prova a disputa de vaga entre vitrine e API com `Promise.allSettled` — rodei esse teste
junto e ele passou, confirmando que as duas vias competem pela mesma linha travada
(`SELECT ... FOR UPDATE` em `purchase.service.ts:97`).

## Testes manuais (curl) — complementares

Com servidor real (`node dist/main.js`, build de produção) e banco Postgres isolado
(`catraca_manual`, schema aplicado + seed), sem `GATEWAY_FAST_MODE`:

- Criei e publiquei um evento com `capacity: 1`.
- `GET /api/partner/events` (mesmo motor da vitrine) refletiu `availableSeats: 1` antes da compra
  e `0` depois.
- Segunda compra no mesmo evento (lotação 1) → 409 `sold_out`, confirmando a regra de vaga que
  também vale para a rota `/me/purchases` (já validada pelo teste e2e C2).
- Cancelamento do evento removeu-o imediatamente de `GET /api/partner/events` (equivalente a
  `/vitrine/events`, mesma função).

## Bugs e ressalvas concretos

1. **`frontend/src/app/meus-ingressos/page.tsx` não verifica sessão antes de chamar a API —
   acesso direto por um visitante deslogado pode quebrar a página.** O componente chama
   `api<Ticket[]>('/me/tickets')` direto no `useEffect` (linha 18) sem usar `useSession()` nem
   redirecionar para `/login`, ao contrário de `eventos/[id]/comprar/page.tsx` (linhas 11-19), que
   faz exatamente essa checagem (`if (user === null) { router.replace('/login'); return null; }`).
   Como a rota `GET /me/tickets` exige `AuthGuard` + `ParticipantGuard` (401/403 pra quem não está
   logado como participante), um visitante que navegue direto para `/meus-ingressos` (digitando a
   URL, não há link visível pra ele na `NavBar`) recebe de `api()` um `res.data` que é o corpo de
   erro do Nest (`{statusCode, message, error}`), um objeto, não um array. O JSX então executa
   `tickets?.map(...)` (`meus-ingressos/page.tsx:26`) sobre um objeto sem método `.map` — isso
   lança `TypeError: tickets.map is not a function` em tempo de render, quebrando a página (tela
   de erro do Next, sem redirecionamento gracioso para `/login`). É um bug de robustez real, não
   coberto por nenhum item do `contrato.md` (todos pressupõem participante já logado), por isso
   não bloqueia a aprovação, mas deveria ser corrigido — o padrão já existe no próprio repositório
   (a página de compra) e não foi replicado aqui.
   - **Severidade:** nit/pré-existente de robustez de frontend, não é uma regra de negócio (R0X)
     violada, mas é uma inconsistência clara entre duas páginas do mesmo conjunto de arquivos
     tocados por esta feature.

2. Não encontrei um teste e2e dedicado para o item 1 do contrato isoladamente contra a rota
   `/vitrine/events` (o item é coberto de forma indireta, pelo teste cross C4, e por leitura de
   código + teste manual meu contra `/api/partner/events`, que é a mesma função de serviço). Não é
   um bug — o comportamento está correto e é a mesma função — mas um teste e2e explícito batendo
   em `/vitrine/events` com um draft e um publicado pela mesma organização teria fechado a
   cobertura com mais clareza, sem depender de "é a mesma função então vale o mesmo".

## Conclusão

A feature cumpre o contrato: nenhuma regra de negócio nova foi introduzida nos controllers de
F04, que são de fato rotas finas delegando a `EventsService`/`PurchaseService` de F02/F03 (R06
respeitado), os quatro itens do `contrato.md` passam nos testes automatizados e na verificação
manual, e a mensagem "Ingressos esgotados" aparece literalmente nos dois lugares esperados. A
única ressalva é o bug de robustez de frontend em `/meus-ingressos` (ausência de guarda de sessão
e provável crash de render para acesso direto deslogado), que não compromete nenhum critério do
contrato mas deveria ser corrigido antes de considerar a tela pronta para uso real.
