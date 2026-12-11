# F02 — Eventos e Gestão — Avaliação independente

**Veredito: APROVADA**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `ea004f2` (feat(F02): eventos e gestão)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

> **Nota desta avaliação-02**: o relatório `avaliacao-01.md` desta feature foi aprovado sem registrar data, commit avaliado nem ferramenta/modelo. Em vez de editar o arquivo já commitado (o que violaria a regra de que nenhum relatório é alterado depois do commit que o criou), esta é uma avaliação nova, do mesmo avaliador independente, reafirmando o mesmo veredito e a mesma evidência do `avaliacao-01.md` para o mesmo commit — agora com os três campos que faltavam.

Avaliador independente (não participou da implementação desta feature). Escopo revisado:
`backend/src/events/{dto.ts,events.controller.ts,events.module.ts,events.service.ts}` (ignorado
`vitrine.controller.ts`, que pertence a F04 conforme instrução). Metodologia: leitura do enunciado
(R01–R04, R13), `spec.md`/`plano.md`/`contrato.md`, leitura do código, execução da suíte
automatizada contra Postgres nativo, e testes manuais tentando quebrar a implementação além do que
o jest cobre.

## Itens do `contrato.md` verificados

| # | Item | Resultado |
|---|------|-----------|
| 1 | Data no passado rejeitada em `POST /events` e `PATCH /events/:id` | **OK** — `events.service.ts:71-75` (`assertFutureDate`), `<=` em vez de `<` (rejeita inclusive data == agora). Testado no jest e manualmente. |
| 2 | Rascunho fica fora de `GET /vitrine/events` **e** `GET /api/partner/events` | **OK** — testado o caso da vitrine no jest; testei manualmente também o lado da API de parceiros (fora do escopo de arquivos desta feature, mas citado no próprio contrato): evento criado sem publicar não aparece em nenhum dos dois (`findSellable()` filtra `status = 'PUBLISHED'`, `events.service.ts:187-189`). |
| 3 | Publicar expõe o evento nas duas listagens | **OK** |
| 4 | Reduzir lotação abaixo das vagas ocupadas é rejeitado (422); aumentar é aceito (200) | **OK**, e testei também o caso de fronteira que o jest não cobre: `capacity == ocupadas` (igual, não menor) — **passa com 200**, como o enunciado exige ("a lotação nunca pode ficar **menor** que as vagas ocupadas", R03). A condição no código é `dto.capacity < ocupadas` (`events.service.ts:120`), estritamente menor — correto. |
| 5 | Preço novo não afeta compra antiga (`priceCentsAtPurchase` do ticket já existente) | **OK** — verificado manualmente criando um ticket direto no banco, mudando `priceCents` do evento via `PATCH`, e conferindo que `tickets.price_cents_at_purchase` continua com o valor antigo. O `EventsService.update` nunca toca a tabela `tickets` (consistente com a decisão registrada na `spec.md`). |
| 6 | URL de gestão isolada por organizador (B não acessa evento de A) | **OK** — `GET /events/:idDeA` autenticado como B → `404` (não 403 — não vaza a existência do recurso, como a spec pede). Testei também `PATCH` e `POST .../cancel` de B sobre evento de A: ambos **404** (mesmo padrão, via `assertOwnership`, `events.service.ts:99-108`). |
| 7 | Cancelamento é irreversível (`PATCH` e `publish` depois de cancelado → 422) | **OK**, e também testei: cancelar um evento ainda em `DRAFT` (nunca publicado) → **422** ("Só é possível cancelar um evento publicado"); cancelar duas vezes seguidas → segunda chamada **422**. |

## Resultado real do jest

```
PASS test/events.e2e-spec.ts
PASS test/auth.e2e-spec.ts

Test Suites: 2 passed, 2 total
Tests:       9 passed, 9 total
Snapshots:   0 total
Time:        3.916 s
```

(5 dos 9 testes são do `events.e2e-spec.ts`: data passada, rascunho/publicado, lotação vs. ocupadas,
isolamento entre organizadores, cancelamento irreversível.)

## Testes manuais adicionais (tentativas de quebrar)

Rodados contra a API de verdade, banco `catraca_test` limpo, organizadores reais da seed
(`organizador1@catraca.dev` / `organizador2@catraca.dev`):

1. **Capacidade exatamente igual às vagas ocupadas** — evento publicado, 5 tickets `CONFIRMED`
   inseridos direto no banco (`capacity = 5`), `PATCH` com `capacity: 5` → **200** (passa, como
   deveria: "menor que" ≠ "menor ou igual a"). `PATCH` com `capacity: 4` logo em seguida → **422**.
2. **Data de início exatamente igual a "agora"** (`new Date().toISOString()` no instante da
   chamada) → **400**, rejeitada. Confirma que a regra é "estritamente no futuro", não
   "maior ou igual a agora".
3. **Acesso cruzado por ID direto em `GET`, `PATCH` e `POST /cancel`** — organizador B contra um
   evento de A em todas as três rotas → **404** nas três (não só na rota lida pelo jest).
4. **ID totalmente inexistente** (não é de outro organizador, não existe de verdade) → **404**,
   mesma mensagem — sem diferença observável que permita um atacante distinguir "não existe" de
   "existe mas não é seu" (bom para R13).
5. **Cancelar um evento em `DRAFT`** (nunca publicado) → **422** "Só é possível cancelar um evento
   publicado" — a regra R11 fala em "evento publicado", e o código respeita isso mesmo sem teste
   automatizado cobrindo esse caminho.
6. **Cancelar duas vezes** → segunda chamada 422, primeira retorna de fato `CANCELLED`.

Nenhum desses casos de borda quebrou a implementação.

## Observações menores (não bloqueantes)

- `POST /events/:id/publish` e `POST /events/:id/cancel` respondem com status **201 Created** em
  caso de sucesso (default do Nest para `@Post()` sem `@HttpCode` explícito — ver
  `events.controller.ts:33-41`). Semanticamente um `200 OK` seria mais apropriado para uma ação
  sobre um recurso já existente (não há criação). O `contrato.md` não fixa esse código para o
  caminho de sucesso (só fixa os de erro: 400/422/404), então isso não é uma violação do contrato,
  mas é uma inconsistência pequena que vale ajustar.
- Em `EventsService.update`, quando o evento está `CANCELLED` **e** o `PATCH` também traz uma data
  inválida, a resposta é `422` ("evento cancelado") e não `400` — a checagem de estado roda antes
  da checagem de formato da data nova. É uma escolha defensável (estado do recurso tem prioridade),
  mas não está explicitada na convenção de código de status do `contrato.md`. Não encontrei nenhum
  teste nem critério que exija a ordem inversa, então não tratei como bug.

## Conclusão

Os 7 itens do contrato passam, a suíte automatizada passa (9/9), e os testes de fronteira
sugeridos pelo roteiro de avaliação (capacidade igual às vagas ocupadas, data igual a "agora",
acesso cruzado por ID em todas as rotas de organizador, cancelamento de rascunho, duplo
cancelamento) não encontraram nenhuma falha de comportamento. **Aprovada**.
