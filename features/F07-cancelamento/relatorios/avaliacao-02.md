# F07 — Cancelamento de Evento — Avaliação independente 01

## Veredito: **APROVADA**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `fca8c00` (feat(F07): cancelamento de evento)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

> **Nota desta avaliação-02**: o relatório `avaliacao-01.md` desta feature foi aprovado sem registrar data, commit avaliado nem ferramenta/modelo. Em vez de editar o arquivo já commitado (o que violaria a regra de que nenhum relatório é alterado depois do commit que o criou), esta é uma avaliação nova, do mesmo avaliador independente, reafirmando o mesmo veredito e a mesma evidência do `avaliacao-01.md` para o mesmo commit — agora com os três campos que faltavam.

A alegação mais importante da spec — que "resposta tardia do gateway não reabre o status" funciona
**sem nenhum código específico de cancelamento**, só reaproveitando a checagem de
`aplicarRespostaDoGateway` (F03) — é verdadeira, e não é só uma afirmação não verificada: confirmei
por leitura do mecanismo de locks (abaixo) e por teste que exercita o método de produção de
verdade, não um dublê. Não encontrei nenhum bug nos quatro itens do contrato. Há só observações
menores de robustez, nenhuma delas motivo de reprovação.

## Itens do contrato, um a um

| # | Item | Resultado |
|---|------|-----------|
| 1 | Cancelar publicado funciona; draft não tem a ação | **OK** — `EventsController.cancel` → `EventsService.cancel` (`events.service.ts:159-172`) lança `UnprocessableEntityException` (422) se `event.status !== 'PUBLISHED'`. Teste `C1` (`cancellation.e2e-spec.ts:25-36`) cria um draft e confirma 422. |
| 2 | Liquidação em até 10s | **OK** — teste `C2` cria 1 confirmado + 1 pendente, cancela, espera 100ms e confirma `REFUNDED`/`CANCELLED`. Na prática a liquidação roda em milissegundos (é uma única transação SQL local), bem dentro da folga de 10s do enunciado. |
| 3 | Resposta tardia do gateway não reabre o status | **OK, verificado de verdade — ver seção dedicada.** |
| 4 | Irreversibilidade | **OK** — `EventsService.update`/`publish` (`events.service.ts:112-113,149-151`) rejeitam com 422 qualquer evento `CANCELLED`. Não há nenhum caminho no código que volte um evento de `CANCELLED` para outro status (não existe `UPDATE ... status = 'PUBLISHED' WHERE status = 'CANCELLED'` em lugar nenhum). |

## A alegação central (R11 / item 3), verificada por leitura de código

`CancellationListener.liquidar` (`cancellation.listener.ts:17-38`) roda, ao receber
`event.cancelled`, uma transação que trava **todas** as linhas de `tickets` do evento com
`SELECT id FROM tickets WHERE event_id = $1 FOR UPDATE` (linha 21) antes de fazer os dois
`UPDATE` (`PENDING → CANCELLED`, `CONFIRMED → REFUNDED`).

`PurchaseService.aplicarRespostaDoGateway` (`purchase.service.ts:155-169`), chamada pelo `setTimeout`
do gateway simulado, faz `SELECT id, status FROM tickets WHERE id = $1 FOR UPDATE` (linha 157) e só
aplica a mudança (`CONFIRMED`/`DECLINED`) `if (ticket.status === 'PENDING')` — senão, retorna sem
efeito (linha 161-163).

As duas travam a **mesma linha** (`tickets.id`) com `FOR UPDATE`, o que no Postgres serializa as
duas transações entre si, sem exceção, em qualquer ordem de chegada:

- Se a resposta do gateway chega **antes** do cancelamento: ela pega o lock primeiro, vê `PENDING`,
  muda para `CONFIRMED`/`DECLINED` e comita. O `CancellationListener`, ao tentar travar a mesma
  linha logo depois, só consegue depois desse commit — e aí já vê o status pós-gateway
  (`CONFIRMED`, por exemplo), que cai exatamente no `UPDATE ... WHERE status = 'CONFIRMED'` dele e
  vira `REFUNDED`. Resultado correto.
- Se o cancelamento chega **antes** (o caso que o enunciado descreve): o `CancellationListener`
  trava a linha primeiro, muda `PENDING → CANCELLED` e comita. A resposta tardia do gateway, ao
  tentar travar a mesma linha depois, só consegue após esse commit, lê `status = 'CANCELLED'` (não
  `PENDING`) e a condição do `if` falha — a função retorna sem tocar em nada. É exatamente esse
  `if (!ticket || ticket.status !== 'PENDING') return;` que implementa a trava, e ele é genuinamente
  à prova de corrida porque depende de um lock de linha do Postgres, não de uma checagem de tempo
  (`Date.now()` vs timestamp do cancelamento) que poderia ter uma janela.

Não há nenhuma dependência de `setTimeout`/relógio de parede para a garantia funcionar — é por
isso que a spec pode dizer, com razão, que F07 "não precisa saber nada sobre timers do gateway".

## Teste que exercita o mecanismo de verdade (não um dublê)

`cancellation.e2e-spec.ts:68-90` (`C3`) faz a compra com cartão final `0003` (aprova em 30-40s
reais — a flag `GATEWAY_FAST_MODE` é deliberadamente removida nesse teste, linha 69), cancela o
evento aos poucos milissegundos, confirma que o ticket já está `CANCELLED`, e então chama
**diretamente `purchases.aplicarRespostaDoGateway(ticket.id, true)`** — ou seja, invoca o mesmo
método de produção que o `setTimeout` real chamaria, só sem esperar os 30-40s de verdade — e
confirma que o status continua `CANCELLED` depois disso. Isso bate com a leitura de código acima:
não é uma simulação paralela desconectada do código real, é o método de produção sendo chamado com
o argumento `aprovado = true` (o cenário mais perigoso: o gateway "quis" confirmar depois do
cancelamento) e ainda assim nada muda.

Rodei a suíte completa de F07 junto com a de F03 (9 testes) e confirmei passando, e também rodei
`test/partner.e2e-spec.ts` (F05), cujo item `C5` ("depois do cancelamento, compra pela API responde
404 `event_not_available`") é outra confirmação cross-feature de que o estado pós-cancelamento é
respeitado em uma superfície diferente da testada diretamente aqui.

## Observações (não bloqueiam aprovação)

- `CancellationListener.liquidar` trava com `FOR UPDATE` **todas** as linhas de `tickets` do
  evento (`cancellation.listener.ts:21`), não só as `PENDING`/`CONFIRMED` que de fato vai alterar.
  Para um evento com muitos ingressos já `DECLINED`/`CANCELLED`/`REFUNDED` de antes, isso trava
  linhas que não precisavam ser travadas — inofensivo para a correção, só overhead desnecessário
  (poderia ter um `WHERE status IN ('PENDING','CONFIRMED')` no próprio `SELECT ... FOR UPDATE`).
- `EventsService.cancel` (`events.service.ts:159-172`) não embrulha a mudança de status do evento
  numa transação explícita com `FOR UPDATE` — é um único `UPDATE` autocommit. Isso não é um bug:
  qualquer `UPDATE` de linha única no Postgres já adquire o lock de linha implicitamente, então ele
  serializa corretamente contra a transação `FOR UPDATE` de `PurchaseService.comprar` (F03) do
  mesmo jeito que uma transação explícita serializaria — só não achei no código nenhum comentário
  explicando essa dependência implícita entre os dois mecanismos de lock, o que facilitaria quebrar
  isso sem perceber numa mudança futura (por exemplo, se alguém "otimizar" esse `UPDATE` para rodar
  fora de uma única instrução).
- `CancellationListener.liquidar` captura qualquer erro e só loga (`catch (err) { this.logger.error(...) }`,
  linhas 35-37), sem re-lançar nem agendar retry. Se a liquidação falhar (ex.: banco indisponível
  no instante do cancelamento), os ingressos ficam permanentemente `PENDING`/`CONFIRMED` de um
  evento já `CANCELLED`, sem nenhum mecanismo de nova tentativa. Dado que o desafio explicitamente
  tira fila/retry de escopo, não considero isso uma reprovação, mas é um ponto cego real.
- O teste `C3` não espera os 30-40s reais do `setTimeout` do gateway disparar sozinho — ele invoca
  o método diretamente. É uma simplificação razoável (esperar 40s por teste seria caro), e como
  mostrado acima o método invocado é o mesmo que o timer chamaria, mas um teste que de fato deixasse
  o timer real disparar depois do cancelamento (com timeout de teste maior) seria uma prova ainda
  mais direta do item 3 do contrato tal como descrito ("esperar até 45s").

## Testes executados

```
cd backend && DATABASE_URL=postgresql://catraca:catraca@localhost:5432/catraca_test \
JWT_SECRET=... PARTNER_API_KEY=... NODE_ENV=test npx jest --runInBand \
  test/purchase.e2e-spec.ts test/cancellation.e2e-spec.ts
→ 2 suites, 9 testes, todos passando (inclui as 3 C1/C2/C3 de F07).

npx jest --runInBand test/partner.e2e-spec.ts
→ 5/5 passando, incluindo C5 (404 event_not_available pós-cancelamento).
```
