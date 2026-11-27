# Por que `vagasOcupadas()` existe duas vezes (e por que não refatoramos)

Achado da avaliação independente de F03 (`features/F03-compra-e-vagas/relatorios/avaliacao-01.md`):
`EventsService.vagasOcupadas()` (`backend/src/events/events.service.ts`) e
`PurchaseService.vagasOcupadas()` (`backend/src/purchase/purchase.service.ts`) executam a MESMA
query SQL, palavra por palavra. É duplicação de verdade, e o `spec.md` de F03 original ("Contratos
internos") já dizia que F02 deveria **consumir** essas funções de `PurchaseService`, não ter as
suas próprias.

## Por que não fundimos as duas

Fazer `EventsService` chamar `PurchaseService.vagasOcupadas()` exigiria `EventsModule` importar
`PurchaseModule` — e isso **inverte** a dependência que o PRD documenta
(`docs/PRD.md`, seção de grafo: `F03 → F02`, nunca o contrário). Essa inversão tem um custo maior
do que a duplicação em si:

- Quebraria a ordem das waves (F02 é wave 2, F03 é wave 3 — F02 não pode depender de código que
  só existe a partir da wave 3).
- `PurchaseModule` já importa `AuthModule` e `GatewayModule`; `EventsModule` importando
  `PurchaseModule` de volta não chega a criar um ciclo de import hoje, mas deixa a base mais frágil
  a um ciclo futuro no primeiro dia em que `PurchaseService` precisar de algo de `EventsService`
  (o que é bem provável — ele já lê `events.status`/`events.capacity` indiretamente).

## Por que a duplicação, aqui, é segura

As duas cópias são idênticas e simples (uma única query de agregação, sem lógica condicional) —
o risco real de duplicação (as duas divergirem silenciosamente com o tempo) é baixo porque qualquer
mudança na regra R05 ("vagas ocupadas = pendentes + confirmados") é observável nos testes das DUAS
features (`events.e2e-spec.ts` e `purchase.e2e-spec.ts`), que falhariam juntos se só uma cópia
fosse atualizada.

A avaliação também encontrou uma divergência de comportamento mais sutil: para um `eventId`
inexistente, a versão de `PurchaseService` retorna `0` silenciosamente, enquanto a de
`EventsService` lança 404 (via `findByIdOrThrow`, chamado antes de contar vagas). Na prática isso
nunca é alcançável pelos pontos de chamada reais — todo caminho que chega a `vagasOcupadas()` em
`EventsService` já passou por `assertOwnership`/`findByIdOrThrow` antes —, mas fica registrado aqui
como um ponto a observar se um novo caminho de chamada for adicionado no futuro sem essa garantia.
