# F03 — Compra e Vagas (motor) — Avaliação independente 01

## Veredito: **APROVADA COM RESSALVAS**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `713e893` (feat(F03): compra e vagas (motor))
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

> **Nota desta avaliação-02**: o relatório `avaliacao-01.md` desta feature foi aprovado sem registrar data, commit avaliado nem ferramenta/modelo. Em vez de editar o arquivo já commitado (o que violaria a regra de que nenhum relatório é alterado depois do commit que o criou), esta é uma avaliação nova, do mesmo avaliador independente, reafirmando o mesmo veredito e a mesma evidência do `avaliacao-01.md` para o mesmo commit — agora com os três campos que faltavam.

A garantia crítica da feature (R07 — vagas nunca passam da lotação sob concorrência) se sustenta:
foi verificada por leitura de código, pela suíte automatizada e por um teste de carga adicional
construído por este avaliador fora da suíte, com concorrência real em nível de HTTP. Não achei
nenhum caso em que a lotação fosse violada. As ressalvas são duas divergências concretas entre o
que a spec/plano prometem e o que o código entrega — nenhuma delas quebra uma regra de negócio,
mas ambas reduzem a confiança que os próprios artefatos da feature deveriam dar.

## Itens do contrato, um a um

| # | Item | Resultado |
|---|------|-----------|
| 1 | Vagas batem com a fórmula | **OK** — teste `C1` passa; fórmula implementada em `purchase.service.ts:67-84` confere com R05. |
| 2 | Compra nasce pendente e responde rápido | **OK** — `comprar()` faz a transação de gravação do ticket e só *depois* (fora do `await`) agenda o gateway com `setTimeout` (`purchase.service.ts:140-145`); a resposta ao chamador não espera o gateway. Teste `C1`/`C5` confirmam isso na prática (retorno em milissegundos). |
| 3 | Sold-out é recusado sem gravar nada | **OK** — teste `C3` passa. Código: o `throw new SemVagaError()` acontece **antes** do `INSERT` (`purchase.service.ts:110-112`), dentro da transação, então o `ROLLBACK` do `withTransaction` (catch em `database.service.ts:33-35`) garante que nada é persistido. |
| 4 | **Carga**: 30 simultâneas, lotação 5 → exatamente 5/25 | **OK, com alta confiança** — ver seção dedicada abaixo. |
| 5 | Cartão 0001 confirma, 0002 recusa e libera vaga | **OK** — teste `C5` passa; tabela do gateway simulado (`gateway.service.ts:24-44`) bate exatamente com a do enunciado (0001/2-5s/aprova, 0002/2-5s/recusa, 0003/30-40s/aprova, 0004/30-40s/recusa, qualquer outro/2-5s/recusa). |
| 6 | Código nunca repete | **PARCIAL — ver divergência 2 abaixo.** Teste `C6` passa, mas gera só 50 tickets, não 500 como o próprio `contrato.md` pede. |
| 7 | Preço gravado é o vigente na hora da compra | **OK** — teste `C7` passa; `price_cents` é lido dentro da mesma transação que conta vagas (`purchase.service.ts:96-100,132`), então uma mudança de preço feita entre as duas compras do teste não contamina o primeiro ticket. |

## R07 — a garantia de concorrência, verificada de verdade

O mecanismo (`purchase.service.ts:94-148`): uma transação `pg` por tentativa de compra que faz
`SELECT ... FOR UPDATE` na linha do `Event` (linha 97), só depois conta `vagasOcupadas` (linha
105-109) e só então insere o `Ticket` (linha 122-136), com `COMMIT`/`ROLLBACK` centralizados em
`DatabaseService.withTransaction` (`database.service.ts:26-39`). Isso é pessimistic locking
clássico: o `FOR UPDATE` faz qualquer segunda transação que tente travar a *mesma* linha de evento
esperar até a primeira commitar ou dar rollback — não há janela entre "contar vagas" e "gravar
ticket" em que outra transação concorrente possa enxergar uma contagem desatualizada, porque
nenhuma outra transação concorrente do mesmo evento consegue nem começar a contar enquanto a
primeira não solta o lock. Eventos diferentes (linhas diferentes) não se bloqueiam entre si, então
o paralelismo entre eventos distintos é real.

Rodei o teste `C4` da suíte (`purchase.e2e-spec.ts`, 30 chamadas simultâneas contra lotação 5)
isoladamente **6 vezes seguidas**, todas batendo exatamente 5 sucesso / 25 `sold_out`:

```
RUN 1-6: ✓ C4 [cross] — 30 compras simultâneas, lotação 5, exatamente 5 sucesso e 25 sold_out
         (332–542 ms cada)
```

Não me contentei com isso porque o teste `C4` chama `PurchaseService.comprar()` diretamente dentro
do mesmo processo Jest — é concorrência real a nível de transação Postgres, mas ainda dentro do
mesmo event loop Node. Para eliminar qualquer dúvida residual, escrevi um script à parte (fora da
suíte, removido depois do teste) que dispara **80 requisições HTTP reais e simultâneas**
(`Promise.allSettled` de 80 `POST /api/partner/events/:id/purchases`, via `supertest`, batendo no
servidor HTTP de fato) contra um evento de lotação 10. Rodei 3 vezes; todas as rodadas deram
exatamente:

```
N=80 ok(202)=10 soldOut(409)=70 other=0
vagasOcupadas final= 10 (capacity=10)
tickets criados= 10 codigos unicos= 10
```

Lotação nunca excedida, nenhum ticket duplicado, nenhum erro inesperado. Combinado com a leitura do
código, considero R07 genuinamente comprovada para este domínio (confiança alta, não "passou uma
vez por sorte").

## Divergências encontradas

**1. `EventsService` duplica a lógica de vagas em vez de delegar em `PurchaseService`, como o
próprio plano prometia.**

`features/F03-compra-e-vagas/plano.md:10-11` diz explicitamente: *"Promover `EventsService.vagasOcupadas`
(stub de F02) para delegar em `PurchaseService` — é a junção das duas specs que já estava
prevista."* Isso não aconteceu: `backend/src/events/events.service.ts:56-69` tem sua própria cópia
quase idêntica de `vagasOcupadas`/`vagasDisponiveis`, com a mesma SQL de
`backend/src/purchase/purchase.service.ts:67-84`, em vez de injetar `PurchaseService` e chamá-lo.
Não é só estilo: os dois já **se comportam diferente** num caso de borda — `PurchaseService.vagasDisponiveis`
retorna `0` se o evento não existe (`purchase.service.ts:80`: `if (!rows[0]) return 0;`), enquanto
`EventsService.vagasDisponiveis` lança `NotFoundException` nesse mesmo caso (via `findByIdOrThrow`,
`events.service.ts:64-69,77-85`). Hoje isso não quebra nenhuma regra de negócio testada porque cada
um é chamado em contextos onde o evento já foi validado antes, mas é exatamente o tipo de
duplicação que a spec de F03 dizia estar eliminando — se R05 um dia mudar, há dois lugares pra
atualizar e só um tem teste direto cobrindo-o (`purchase.e2e-spec.ts`; não achei teste de unidade
para `EventsService.vagasOcupadas` isoladamente).

**2. O teste de unicidade de código (`C6`) verifica 50 tickets, não os 500 que o `contrato.md`
pede.**

`features/F03-compra-e-vagas/contrato.md:17` especifica *"Gerar 500 tickets em teste, nenhum `code`
duplicado"*. O teste real (`backend/test/purchase.e2e-spec.ts:109-125`) gera apenas 50. Na prática
isso não é um risco real de colisão (alfabeto de 32 símbolos, 8 caracteres, ~1,1 trilhão de
combinações — a probabilidade de colisão em 50 ou 500 tentativas é desprezível de qualquer forma),
mas é uma divergência objetiva e fácil de checar entre o que o contrato promete verificar e o que
o teste de fato verifica.

## Observações menores (não bloqueiam aprovação)

- Não há, dentro da suíte de F03 (`purchase.e2e-spec.ts`), um teste explícito para "cartão sem 16
  dígitos é rejeitado antes de criar o ingresso". A regra está implementada corretamente via
  `class-validator` em `backend/src/purchase/dto.ts:1-11` e `backend/src/partner/dto.ts:1-11`
  (`@Length(16,16)` + `@Matches(/^\d{16}$/)`), e é exercitada em `test/partner.e2e-spec.ts:55-57`
  (`cardNumber: '123'` → 422 `invalid_request`), mas essa cobertura vive em F05, não em F03 — um
  leitor que olhasse só os testes de F03 não veria essa regra do enunciado confirmada ali.
- `aplicarRespostaDoGateway` (linha 155-169) e a tabela do gateway (`gateway.service.ts`) batem
  exatamente com a tabela do enunciado; `GATEWAY_FAST_MODE` só altera o atraso, nunca a decisão de
  aprovação — confirmado por leitura e pelos testes rodando com a flag ligada.

## Testes executados

```
cd backend && DATABASE_URL=postgresql://catraca:catraca@localhost:5432/catraca_test \
JWT_SECRET=... PARTNER_API_KEY=... NODE_ENV=test npx jest --runInBand \
  test/purchase.e2e-spec.ts test/cancellation.e2e-spec.ts
→ 2 suites, 9 testes, todos passando.

npx jest --runInBand -t "30 compras simultâneas" test/purchase.e2e-spec.ts   (x6 rodadas isoladas)
→ 6/6 passando, sempre 5 sucesso / 25 sold_out.

npx jest --runInBand test/partner.e2e-spec.ts
→ 5/5 passando (cross-check de F05, inclui validação de cartão e disputa de vaga cross-canal).

Script ad hoc (não commitado): 80 POSTs HTTP concorrentes reais contra lotação 10, via supertest.
→ 3/3 rodadas: exatamente 10 sucesso (202) / 70 sold_out (409), 10 tickets únicos gravados.
```
