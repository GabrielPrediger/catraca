# F04 — Vitrine e Meus Ingressos — Spec

## Decisões técnicas

- Next.js (App Router), Tailwind. Três páginas públicas/participante:
  - `/` — vitrine: lista `GET /vitrine/events` (só `PUBLISHED`), cartão com nome, data, local,
    preço, vagas; se `vagasDisponiveis === 0`, o botão de compra vira o texto "Ingressos esgotados"
    em vez de formulário.
  - `/eventos/:id/comprar` — formulário de compra (e-mail do comprador vem da sessão; campo de
    cartão). Chama `POST /me/purchases` (rota autenticada de participante, que por baixo chama o
    mesmo `PurchaseService.comprar` de F03 com `channel: WEB`).
  - `/meus-ingressos` — lista `GET /me/tickets`, mostrando evento, status (rótulo em português,
    conforme a tabela do brief) e código.
- Atualização de status é por reload manual (fora de escopo tempo real) — a própria página de
  "Meus ingressos" só não faz polling nenhum; o enunciado aceita "recarregar a página".
- **Arquivos tocados:** só as páginas de participante/visitante —
  `frontend/src/app/page.tsx`, `login/`, `cadastro/`, `meus-ingressos/`, `eventos/[id]/comprar/` —
  mais `frontend/src/lib/api.ts` (cliente HTTP fino) e, no backend, uma rota fina
  `backend/src/purchase/me-purchases.controller.ts` + `events/vitrine.controller.ts` (ambos
  delegam 100% para `EventsService`/`PurchaseService` de F02/F03, sem lógica de negócio nova) —
  por isso esta feature entra na wave paralela: não compete por arquivo com F05 (que é só
  `backend/src/partner/**`) nem com F06 (`backend/src/checkin/**` +
  `frontend/src/app/organizador/**`).

## Contratos internos

- Não provê nada para outras features (é uma folha do grafo).
