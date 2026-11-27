# F03 — Compra e Vagas (motor) — Spec

## Decisões técnicas

### Modelo

`Ticket`: `id`, `eventId` (FK), `code` (único, 8 chars alfanuméricos maiúsculos), `buyerEmail`,
`participantId` (FK `User`, nulo em compra por parceiro), `priceCentsAtPurchase`, `status`
(`PENDING` | `CONFIRMED` | `DECLINED` | `CANCELLED` | `REFUNDED`), `checkedIn` (bool),
`checkedInAt`, `channel` (`WEB` | `PARTNER`), `cardLast4`, `createdAt`, `updatedAt`.

### R05 — vagas

`vagasOcupadas(eventId) = count(Ticket where eventId = X and status in (PENDING, CONFIRMED))`.
`vagasDisponiveis = event.cancelled ? 0 : event.capacity - vagasOcupadas`. Calculado sempre on the
fly, nunca cacheado num contador — simplicidade > performance, e o domínio é pequeno (R07 já cobre
a garantia de corretude sob carga, que é o que importa).

### R07 — concorrência: a garantia real do desafio

**Problema:** duas requisições de compra do mesmo evento, chegando ao mesmo tempo (seja pela
vitrine, pela API, ou uma de cada), não podem fazer `vagasOcupadas` passar de `capacity`. Checar
antes de gravar não resolve — entre o `SELECT` e o `INSERT` a outra requisição pode ter entrado.

**Solução escolhida:** uma única transação Postgres por tentativa de compra, que:

1. Executa `SELECT id, capacity, status, priceCents FROM "Event" WHERE id = $1 FOR UPDATE` — o
   `FOR UPDATE` pega um **lock de linha** no evento. Qualquer outra transação que tente comprar o
   *mesmo* evento espera aqui até a primeira commitar ou dar rollback. Eventos diferentes não se
   bloqueiam entre si (cada um tem sua própria linha), então duas compras de eventos diferentes
   continuam paralelas de verdade.
2. Ainda dentro da transação, conta `vagasOcupadas` (agora com a garantia de que nenhuma outra
   transação concorrente está no meio de uma compra do mesmo evento).
3. Se houver vaga, insere o `Ticket` (`status: PENDING`) e comita. Se não houver, dá rollback e
   responde `sold_out` — nada é escrito.

Isso é **pessimistic locking** via `SELECT ... FOR UPDATE`, implementado com uma transação `pg`
pura (`DatabaseService.withTransaction`: `BEGIN` → `SELECT ... FOR UPDATE` → conta vagas → insere
→ `COMMIT`/`ROLLBACK`) — ver `docs/decisoes/sem-prisma.md` para o porquê de não ser Prisma aqui. É
a resposta à pista do enunciado: "pesquisar como o seu armazenamento garante isso" — Postgres
garante serialização por linha nativamente, sem precisar de fila externa, Redis ou optimistic
retry.

Por que não *optimistic concurrency* (version column + retry)? Com rajadas de 30 requisições
simultâneas pro mesmo evento (critério de aceite), um `retry loop` sob alta contenção gastaria
muito mais round-trips do que simplesmente esperar a fila do lock — e o `FOR UPDATE` dá
atomicidade *garantida* na primeira tentativa, o que é mais fácil de provar correto.

### R06/R08 — gateway assíncrono simulado

Não existe um serviço de gateway separado: é um módulo interno (`GatewayModule`) que, ao receber
`simularResposta(ticketId, cardNumber)`, calcula o resultado (aprovado/recusado) e o atraso (2–5s
ou 30–40s, conforme o final do cartão, com `Math.random()` dentro da faixa) e agenda, via
`setTimeout`, uma chamada a `PurchaseService.aplicarRespostaDoGateway(ticketId, aprovado)`. Isso
roda no mesmo processo Node da API — não precisa de fila/worker separado pro escopo deste desafio,
e o atraso é configurável por variável de ambiente só no modo de teste local (`GATEWAY_FAST_MODE`),
nunca no modo padrão usado pelo avaliador.

`aplicarRespostaDoGateway` também roda dentro de uma transação com `SELECT ... FOR UPDATE` no
*ticket* (não no evento): se o ticket não estiver mais `PENDING` (porque o evento foi cancelado
enquanto a resposta estava a caminho — R11), a resposta é descartada sem efeito. É exatamente o
mecanismo que faz "resposta do gateway que chegue depois do cancelamento não mudar nada" (F07.C3)
funcionar sem F07 precisar saber nada sobre timers do gateway.

### R09 — código do ingresso

Gerado com um alfabeto de 32 símbolos (sem 0/O/1/I, pra evitar confusão visual), 8 caracteres,
checado contra a constraint `UNIQUE` do banco; colisão (rara) é tratada com retry — e como o código
nunca é reciclado de um ingresso cancelado (a coluna é imutável e o registro nunca é apagado), a
unicidade "mesmo entre cancelados" (R09) é automática.

## Contratos internos

- `PurchaseService.comprar({ eventId, buyerEmail, cardNumber, participantId?, channel })` → usado
  por F04 (compra na vitrine) e F05 (compra pela API) — é o mesmo método, só muda o `channel` e se
  `participantId` vem preenchido.
- `PurchaseService.vagasOcupadas(eventId)` / `vagasDisponiveis(eventId)` — usado por F02 (validação
  de lotação) e F06 (painel).
- `PurchaseService.listarPorParticipante(participantId)` — usado por F04 ("Meus ingressos").
- `PurchaseService.buscarPorCodigo(eventId, code)` e `.checkIn(ticketId)` — usado por F06.
