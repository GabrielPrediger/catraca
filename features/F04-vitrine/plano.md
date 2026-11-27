# F04 — Plano

1. `backend/src/purchase/me-purchases.controller.ts`: `POST /me/purchases` (`ParticipantGuard`,
   delega em `PurchaseService.comprar` com `channel: WEB` e `participantId` da sessão), `GET
   /me/tickets` (delega em `listarPorParticipante`).
2. `frontend`: página `/` (vitrine), `/eventos/[id]/comprar`, `/meus-ingressos`.
3. Componente de rótulo de status (mapa `status → label` em português, igual ao brief).
4. Testes e2e leves (supertest) das duas rotas novas; teste de frontend (Playwright, 1 fluxo feliz:
   logar, comprar, ver em "Meus ingressos").
