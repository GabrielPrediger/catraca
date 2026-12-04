# F06 — Check-in e Painel — Avaliação independente (01)

## Veredito: **APROVADA COM RESSALVAS**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `f8c0b7d` (feat(F06): check-in e painel — branch `feature/f06-checkin-painel`, mergeada em `6a257c6`/PR #3)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

Avaliador independente — não implementou esta feature. Ressalvas = itens que não bloqueiam a
entrega mas merecem correção de curto prazo (ambos de baixo risco; nenhum dos dois quebra um
critério de aceite). Achado principal (condição de corrida no check-in) foi **encontrado e
corrigido durante esta própria rodada de avaliação** — ver seção "Achado principal" abaixo.

---

## Itens do contrato (`contrato.md`) verificados um a um

| # | Item | Verificado como | Resultado |
|---|------|------------------|-----------|
| 1 | As cinco mensagens de check-in, na ordem certa | Leitura de código linha a linha + teste `C1/C2` + teste temporário isolando o caso de borda (ingresso PENDING com evento já CANCELLED) | **OK** |
| 2 | Check-in só libera ingresso confirmado e não usado | Coberto pelas situações 3/4/5 do item 1 | **OK** |
| 3 | Painel bate com o estado real | Teste `C3` + leitura da query SQL de `painel()` | **OK**, com ressalva de documentação (ver abaixo) |
| 4 | Cancelamento aparece no check-in e no painel | Teste `C4` | **OK** |
| 5 | Isolamento entre organizadores | Teste `C5` (404 para organizador B) | **OK** |
| 6 | Dois check-ins simultâneos do mesmo código não liberam duas entradas | Teste `C6` (achado desta avaliação, já corrigido) | **OK** (depois da correção) |

## R10 — a cadeia de prioridade (5 mensagens, nessa ordem)

Código real, `backend/src/purchase/purchase.service.ts:236-258` (`checkin()`):

```ts
if (!ticket) return 'Ingresso inválido para este evento';
if (event.status === 'CANCELLED') return 'Evento cancelado';
if (ticket.status !== 'CONFIRMED') return 'Ingresso não confirmado';
if (ticket.checked_in) return 'Ingresso já utilizado';
// senão: marca checked_in = true, 'Entrada liberada'
```

- É uma cadeia de `if` sequenciais com `return` antecipado, **não** um `switch` — confirmado por
  leitura direta. A ordem de avaliação é garantida pela ordem textual dos `if`s.
- A ordem bate exatamente com R10 (1→5).
- **Caso de borda do enunciado da avaliação** (ingresso `PENDING` num evento já `CANCELLED` deveria
  responder "Evento cancelado", prioridade 2, e não "Ingresso não confirmado", prioridade 3):
  testado com um teste temporário que insere um ticket `PENDING` direto no banco (via
  `criarTicketDireto`) e força `events.status = 'CANCELLED'` via SQL direto — **sem** passar pelo
  liquidador assíncrono de R11, para isolar exatamente a pergunta "o código checa `event.status`
  antes de `ticket.status`?". Resultado: `'Evento cancelado'`, como esperado. O teste temporário foi
  revertido depois (não ficou no repositório) porque o item já está coberto, de forma menos
  isolada, pelo teste oficial `C4` (que cancela via fluxo real e confirma a mesma mensagem).
  A ordem de checagem no código (`event.status` antes de `ticket.status !== 'CONFIRMED'`) é
  estruturalmente correta para esse caso, independente de qual status o ticket tenha no momento.
- A consulta do ingresso já filtra `code = $1 AND event_id = $2` na mesma query
  (`purchase.service.ts:238`), então "código não existe" e "código de outro evento" caem no mesmo
  branch (`!ticket`), exatamente como pede a situação 1 de R10 ("O código não existe ou é de outro
  evento").

## Achado principal — condição de corrida no check-in (encontrada e corrigida nesta avaliação)

**Antes da correção**, `checkin()` lia o ingresso com um `SELECT` simples (sem `FOR UPDATE`),
diferente do padrão usado em `comprar()` para proteger R07 (vagas) com
`SELECT ... FOR UPDATE` dentro da mesma transação. Isso deixava uma janela real: dois check-ins
do mesmo código, disparados quase ao mesmo tempo, podiam ambos ler `checked_in = false` antes de
qualquer um committar o `UPDATE`, e os dois responderiam **"Entrada liberada"** — um double
check-in, o próprio problema que a tela de check-in existe para evitar (duas pessoas entrando com
o mesmo ingresso escaneado por operadores diferentes, ou double-tap no formulário).

Como validei: como a reprodução via `Promise.all` de duas chamadas HTTP (e depois duas chamadas
diretas ao `PurchaseService.checkin()`) não disparou a corrida de forma confiável em ambiente local
(a janela é curta demais para o Node/driver `pg` entrelaçarem de forma determinística em uma
máquina local rápida), simulei manualmente o entrelaçamento exato com dois clients `pg` brutos:
`BEGIN` nos dois, `SELECT` nos dois (ambos liam `checked_in = false`, confirmando a ausência de
lock), e só então `UPDATE` + `COMMIT` em sequência — reproduzindo exatamente a sequência de
statements que o código rodava. Essa simulação confirmou, de forma determinística, a leitura
stale nos dois lados antes de qualquer commit: ambas as transações decidiriam "Entrada liberada"
com o código anterior.

**Correção aplicada** (já no código, verificada por mim): `SELECT ... FOR UPDATE` no ingresso em
`purchase.service.ts:239`, com comentário explícito (linhas 226-235) citando a analogia com R07.
Com a trava, a segunda transação bloqueia no `SELECT ... FOR UPDATE` até a primeira committar, e aí
lê `checked_in = true`, caindo corretamente em "Ingresso já utilizado".

Teste `C6` (`backend/test/checkin.e2e-spec.ts:145-166`) cobre isso: dispara duas chamadas
`purchases.checkin()` em paralelo para o mesmo código confirmado e espera exatamente uma
`'Entrada liberada'` e uma `'Ingresso já utilizado'`. Passou nas 5 execuções consecutivas que rodei
(com e sem a trava — sem a trava eu não consegui fazer o teste falhar de forma confiável via
`Promise.all`, o que é esperado dado o tamanho da janela; a prova de que o bug existia veio da
simulação manual com SQL puro, não deste teste automatizado isoladamente).

`contrato.md` e `spec.md`/comentário de código já refletem o achado (item 6 / `F06.C6`, sem
critério de aceite formal no PRD original — é um achado de avaliação, não um R0X pré-existente).

## Ressalva 1 — `spec.md` desatualizado quanto à fórmula de "Check-ins" do painel

> **Nota pós-avaliação:** `spec.md` foi corrigido logo após esta avaliação para refletir a fórmula real (`checkins = count(checkedIn=true)`, independente do status) — ver histórico do arquivo. O texto abaixo é o estado encontrado NO MOMENTO da avaliação, preservado como registro.


`features/F06-checkin-painel/spec.md:17` documenta:

```
checkins = count(status=CONFIRMED AND checkedIn=true)
```

Mas o código real (`purchase.service.ts:209`, dentro de `painel()`) implementa:

```sql
count(*) FILTER (WHERE checked_in) AS checkins
```

— ou seja, **sem** o filtro `status = 'CONFIRMED'`. O comentário no próprio código
(`purchase.service.ts:202-205`) justifica a escolha citando o enunciado: "Ter passado pelo
check-in não é um status: é uma informação à parte" — logo um ingresso que fez check-in e depois
teve o evento cancelado (virando `REFUNDED`) continua contando em "Check-ins", porque o check-in já
aconteceu e é irreversível.

Na minha leitura do enunciado, a interpretação do **código** é a correta (R12 fala de "Check-ins"
como contagem própria, e a citação "é uma informação à parte" é direta); o teste oficial `C4`
(`checkin.e2e-spec.ts:142`) inclusive afirma exatamente esse comportamento (`checkins` continua 1
depois do ingresso virar estornado). O problema é que **a spec.md ficou com a fórmula antiga**,
divergente do que foi de fato implementado e testado — um agente futuro que leia só a spec.md
chegaria a uma fórmula errada. Recomendo atualizar `spec.md:17` para
`checkins = count(checkedIn=true)` (sem a condição de status), para a spec parar de contradizer o
código e o teste.

## Ressalva 2 (nitpick, não bloqueia) — acesso a `event.status` sem checar `event` existe

Em `purchase.service.ts:243-244`, `checkin()` sempre executa
`SELECT status FROM events WHERE id = $1` e lê `event.status` (linha 249) sem checar se
`eventRes.rows[0]` existe. Isso nunca quebra pelo caminho real, porque o controller
(`checkin.controller.ts:23`) chama `assertOwnership` antes, que já lança 404 se o evento não
existir — mas se `purchases.checkin()` for chamado de algum outro lugar sem essa guarda (ou se
um teste futuro chamar o service direto com um `eventId` inválido), o acesso a `event.status`
estoura um `TypeError` não tratado (500 cru) em vez de um erro específico. Baixo risco, mas vale
uma guarda defensiva (`if (!event) throw new NotFoundException(...)`) por robustez.

## Saída real dos testes (`test/checkin.e2e-spec.ts`, suíte completa, com a correção aplicada)

```
PASS test/checkin.e2e-spec.ts (5.001 s)
  F06 — Check-in e Painel
    ✓ C1/C2 — as cinco mensagens de check-in, na ordem certa (476 ms)
    ✓ C3 — o painel bate com o estado real (400 ms)
    ✓ C4 [cross] — cancelamento aparece no check-in e no painel (479 ms)
    ✓ C6 — dois check-ins simultâneos do mesmo código não liberam duas entradas (mesma classe de R07) (331 ms)
    ✓ C5 [cross] — organizador B não acessa painel/check-in de evento de A (427 ms)

Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
```

Comando usado:

```
cd backend
DATABASE_URL=postgresql://catraca:catraca@localhost:5432/catraca_test \
JWT_SECRET=catraca-test-secret-0000000000000000000000 \
PARTNER_API_KEY=catraca-partner-key-dev \
NODE_ENV=test \
npx jest --runInBand test/checkin.e2e-spec.ts
```

## Outras conferências feitas

- Frontend (`frontend/src/components/PainelECheckin.tsx`): seis métricas do painel renderizadas,
  formulário de check-in com mensagem de resultado; integrado em
  `frontend/src/app/organizador/eventos/[id]/page.tsx:83` por uma única linha condicional
  (`evento.status !== 'DRAFT'`), como a spec.md descreve.
- R13 (isolamento): `events.service.ts:99-108` (`assertOwnership`) lança 404 quando
  `organizer_id` não bate — chamado antes de qualquer leitura de ingresso em ambas as rotas de
  `CheckinController`. Confirmado pelo teste `C5`.
- `vagasDisponiveis` usado no painel é o mesmo de F03 (R05): `capacity - ocupadas`, zero se evento
  cancelado (`purchase.service.ts:75-84`) — consistente com R05 citado na spec.
- `receita` usa `price_cents_at_purchase` (preço travado no momento da compra, não o preço atual do
  evento) — correto para R12 ("preço vigente no momento de cada compra") e para R03.

## Conclusão

O item de concorrência era um bug real e concreto (não um nitpick teórico — demonstrado por
simulação determinística do entrelaçamento de duas transações), da mesma classe que o próprio
enunciado usa como exemplo de "cada feature sozinha funciona, juntas não" (R07 sobre vagas). Foi
corrigido e testado antes do fechamento desta avaliação, com o teste de regressão (`C6`)
permanecendo na suíte. As duas ressalvas restantes são de baixo risco (uma é só de documentação,
a outra é uma guarda defensiva que nunca é exercida pelo caminho real). Por isso o veredito é
**aprovada com ressalvas**, não reprovada: nenhum critério de aceite do PRD está quebrado hoje, mas
a spec.md deveria ser corrigida para não contradizer o código testado.
