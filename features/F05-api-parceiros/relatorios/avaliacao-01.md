# F05 — API de Parceiros — Avaliação independente 01

## Veredito: **APROVADA**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `d6d198f` (feat(F05): API de parceiros — branch `feature/f05-api-parceiros`, mergeada em `249ac97`/PR #2)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

Avaliador independente (não implementou a feature). Metodologia: leitura do enunciado original
(seção "API de parceiros (contrato fixo)"), da spec e do contrato de F05, leitura de todo o código
em `backend/src/partner/**` e dos serviços que ele consome (`EventsService.findSellable`/
`findSellableById`, `PurchaseService.comprar`/`buscarPorId`), execução da suíte automatizada e
bateria extensa de testes manuais via `curl` contra um servidor real (`node dist/main.js`, build
de produção) e um banco Postgres isolado, com schema aplicado e seed rodada, sem
`GATEWAY_FAST_MODE` (ou seja, nas mesmas condições em que o avaliador do curso roda).

> Nota operacional: o Postgres do ambiente está saudável (`pg_lsclusters` mostra o cluster 16
> online na porta 5432); não houve queda durante esta avaliação.

## Testes automatizados

```
DATABASE_URL=postgresql://catraca:catraca@localhost:5432/catraca_test \
JWT_SECRET=... PARTNER_API_KEY=... NODE_ENV=test \
npx jest --runInBand test/partner.e2e-spec.ts
```

Resultado: **PASS** (5 testes: C2, C3, C1/C6, C4 [cross], C5 [cross]).

## Itens do `contrato.md` verificados um a um (com evidência de `curl`)

### Item 2 — 401 sem/errada chave, nas três rotas

```
$ curl -s -w '\nSTATUS:%{http_code}\n' http://localhost:8081/api/partner/events
{"error":"unauthorized"}
STATUS:401

$ curl -s -w '\nSTATUS:%{http_code}\n' http://localhost:8081/api/partner/events -H 'X-Api-Key: chave-errada'
{"error":"unauthorized"}
STATUS:401

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/x/purchases
{"error":"unauthorized"}
STATUS:401

$ curl -s -w '\nSTATUS:%{http_code}\n' http://localhost:8081/api/partner/tickets/x
{"error":"unauthorized"}
STATUS:401
```

Testei também uma chave de comprimento diferente da correta (`X-Api-Key: curta`), pra garantir que
o guard (`PartnerApiKeyGuard`, que usa `crypto.timingSafeEqual` — `partner-api-key.guard.ts:12-19`)
não lança uma exceção não tratada por comparar buffers de tamanhos diferentes: ele checa
`a.length === b.length` antes de chamar `timingSafeEqual`, então não quebra.

```
$ curl -s -w '\nSTATUS:%{http_code}\n' http://localhost:8081/api/partner/events -H 'X-Api-Key: curta'
{"error":"unauthorized"}
STATUS:401
```

**Resultado: OK** — corpo e status exatos nas três rotas, em todos os casos (sem header, chave
errada do mesmo tamanho, chave de tamanho diferente).

### Item 3 [cross] — `GET /events` só lista à venda, com `availableSeats` certo

Criei um evento publicado com `capacity: 1` e um segundo evento como rascunho (nunca publicado).

```
$ curl -s http://localhost:8081/api/partner/events -H 'X-Api-Key: ...'
[{"id":"6c5fda03-...","name":"Show Teste","startsAt":"2026-11-28T11:43:12.000Z","priceCents":5000,"availableSeats":1}]
```

Campos exatamente `{ id, name, startsAt, priceCents, availableSeats }` — sem campos extras (nem
`location`, nem `capacity`, nem `status`), o rascunho não aparece. Depois de cancelar o evento
publicado:

```
$ curl -s http://localhost:8081/api/partner/events -H 'X-Api-Key: ...'
[]
```

**Resultado: OK.**

### Item 1 e 6 — as três rotas seguem o contrato fixo; 422 em corpo inválido; 404 em ticket inexistente

```
$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"a@a.com","cardNumber":"123"}'
{"error":"invalid_request"}
STATUS:422

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"nao-eh-email","cardNumber":"4000000000000001"}'
{"error":"invalid_request"}
STATUS:422

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{}'
{"error":"invalid_request"}
STATUS:422

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/evento-que-nao-existe/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"a@a.com","cardNumber":"4000000000000001"}'
{"error":"event_not_available"}
STATUS:404

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"a@a.com","cardNumber":"4000000000000001"}'
{"ticketId":"2c679e34-37fc-482b-8c59-e02c88aa8910","code":"MKVNS7N2","status":"pending"}
STATUS:202

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"b@b.com","cardNumber":"4000000000000001"}'
{"error":"sold_out"}
STATUS:409

$ curl -s http://localhost:8081/api/partner/tickets/2c679e34-37fc-482b-8c59-e02c88aa8910 -H 'X-Api-Key: ...'
{"ticketId":"2c679e34-...","code":"MKVNS7N2","eventId":"6c5fda03-...","status":"confirmed","checkedIn":false}

$ curl -s -w '\nSTATUS:%{http_code}\n' http://localhost:8081/api/partner/tickets/nao-existe -H 'X-Api-Key: ...'
{"error":"ticket_not_found"}
STATUS:404
```

Pontos conferidos literalmente contra o enunciado:
- `202` com exatamente `{ticketId, code, status:"pending"}`, sem campos extras — **OK**.
- `422` com exatamente `{"error":"invalid_request"}` para cartão curto, e-mail inválido e corpo
  vazio — **OK** (cobre mais casos que o mínimo do contrato, que só pedia "cardNumber curto").
- `404` com exatamente `{"error":"event_not_available"}` para evento inexistente — **OK**.
- `409` com exatamente `{"error":"sold_out"}` quando a vaga já foi ocupada — **OK**.
- `GET /tickets/:id` responde `200` com `{ticketId, code, eventId, status, checkedIn}`, e o
  **status em minúsculo** (`"confirmed"`, não `"CONFIRMED"`) — conferido também com cartão
  `...0002` (recusado), que resultou em `"declined"` (minúsculo) após o gateway resolver — **OK**.
  Isso é feito em `partner.controller.ts:73` com `ticket.status.toLowerCase()`.
- `404` com exatamente `{"error":"ticket_not_found"}` para ticket inexistente — **OK**.

**Resultado: OK**, em todos os sub-itens, inclusive os reforçados além do mínimo pedido pelo
contrato (e-mail inválido, corpo vazio, cartão recusado).

### Item 4 [cross] — compra pela API disputa vaga com a vitrine

Coberto pelo teste automatizado `partner.e2e-spec.ts` ("C4 [cross]"), que dispara uma compra pela
vitrine (`/me/purchases`) e uma pela API de parceiros simultaneamente contra um evento de
`capacity: 1`, com `Promise.allSettled`, e verifica que exatamente uma das duas teve sucesso
(201 ou 202). **PASS**. Não repeti esse teste de concorrência manualmente via `curl` (teste de
corrida é mais confiável automatizado do que via shell), mas o mecanismo de exclusividade
(`SELECT ... FOR UPDATE` em `purchase.service.ts:97`, dentro da mesma transação que conta vagas e
insere o ticket) é o mesmo para os dois canais — não há bifurcação de lógica entre
`MePurchasesController` e `PartnerController`, ambos chamam
`PurchaseService.comprar(...)` (ver `partner.controller.ts:44-50` vs.
`me-purchases.controller.ts:30-36`), só muda `channel` e `participantId`.

**Resultado: OK.**

### Item 5 [cross] — 404 em evento cancelado

```
$ curl -s -b org.cookies -X POST http://localhost:8081/events/$EVENT_ID/cancel
{"id":"6c5fda03-...","status":"CANCELLED",...}

$ curl -s -w '\nSTATUS:%{http_code}\n' -X POST http://localhost:8081/api/partner/events/$EVENT_ID/purchases \
    -H 'X-Api-Key: ...' -H 'Content-Type: application/json' -d '{"buyerEmail":"c@c.com","cardNumber":"4000000000000001"}'
{"error":"event_not_available"}
STATUS:404
```

**Resultado: OK.**

## Ordem de validação (chave → corpo → existência do evento → vaga)

Confirmada por leitura do `partner.controller.ts`: o `@UseGuards(PartnerApiKeyGuard)` roda antes
de tudo (nível de controller, `partner.controller.ts:16`); o `ValidationPipe` global valida o DTO
(`PartnerPurchaseDto`) antes do corpo do handler rodar, então corpo inválido nunca chega a tocar o
banco; dentro do handler, `findSellableById` roda antes de `purchases.comprar`
(`partner.controller.ts:39-50`), então "evento inexistente/indisponível" é checado antes de
"sem vaga". Essa ordem bate exatamente com a spec e foi confirmada empiricamente: chave errada
sempre dá 401 mesmo com corpo malformado; corpo malformado em evento existente dá 422 antes de
qualquer verificação de evento/vaga (testei isso explicitamente — ver evidências acima, onde o
corpo inválido foi enviado contra um `eventId` real e ainda assim retornou 422, não 404).

## Filtro de exceções (`PartnerExceptionFilter`) — observação, não bug bloqueante

`partner-exception.filter.ts` usa `@Catch()` sem argumento, ou seja, captura **qualquer** exceção
não tratada na superfície `/api/partner` (não só as esperadas pelo contrato) e a transforma em
`422 {"error":"invalid_request"}` por padrão (linha 23), a menos que seja `PartnerApiError` ou
`UnauthorizedException`. Isso é deliberado e documentado no comentário do arquivo (linha 6-7) e
funciona corretamente para os casos do contrato (erros de validação do `class-validator` viram
422, como esperado). O efeito colateral é que um erro de infraestrutura genuíno e inesperado (ex.:
uma falha de conexão com o banco no meio de uma consulta) também seria relatado ao parceiro como
`422 invalid_request` em vez de um 500 — o que mascara o problema real para quem está depurando o
serviço, embora não viole nenhum item literal do contrato (o enunciado não define o que acontece
em erro de infraestrutura). Não testei esse caminho propositalmente quebrando o banco, porque isso
desviaria do que o contrato pede verificar; registro aqui como observação de robustez, não como
bug que reprove a feature.

## Bugs/achados concretos

Não encontrei nenhum desvio do contrato literal (status codes e corpos JSON) nos testes
automatizados nem nos manuais. O único ponto a observar é o `@Catch()` genérico do
`PartnerExceptionFilter` (`partner-exception.filter.ts:9-25`) descrito acima — não é um bug de
contrato, é uma escolha de design que troca clareza de depuração de erros 5xx por garantir que a
superfície de parceiro nunca vaze o formato padrão de erro do Nest (`{statusCode, message, error}`)
em vez do `{"error": "<codigo>"}` exigido. Dado que o enunciado é estrito sobre o formato de erro
("sem variação"), essa é uma decisão defensável, mas vale registrar para quem for depurar
incidentes reais no futuro.

## Conclusão

Todos os seis itens do `contrato.md` de F05 foram verificados um a um — tanto pela suíte
automatizada (`partner.e2e-spec.ts`, 5/5 passando) quanto por testes manuais de `curl` contra um
servidor real, com corpos de resposta colados acima, campo a campo, para as três rotas e os cinco
status codes previstos (200, 202, 401, 404, 409, 422). O guard de API key usa comparação em tempo
constante corretamente (incluindo o caso de chaves de tamanho diferente), a ordem de validação
(chave → corpo → evento → vaga) é a do enunciado, o `status` do ticket vem em minúsculo como
exigido, e a compra pela API disputa a mesma vaga que a compra pela vitrine porque os dois canais
passam pelo mesmo `PurchaseService.comprar`. Aprovada sem ressalvas que bloqueiem a entrega.
