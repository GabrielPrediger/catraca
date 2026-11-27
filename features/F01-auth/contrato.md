# F01 — Contrato

## Pré-requisitos de ambiente

- Stack de pé via `./scripts/up.sh` (API em `$API_URL`, Postgres migrado e seedado).
- Variáveis `JWT_SECRET` e `SEED_*` presentes (ver `.env.example`).

## Itens verificáveis

| # | Item | Como verificar |
|---|------|-----------------|
| 1 | Cadastro de participante funciona | `POST $API_URL/auth/signup` com nome/e-mail/senha novos → 201 e cookie de sessão setado |
| 2 | Login de participante funciona | `POST $API_URL/auth/login` com as credenciais acima → 200, `GET /auth/me` retorna `role: "PARTICIPANT"` |
| 3 | Organizadores só existem via seed | Repositório não tem rota de cadastro de organizador (busca por `organizer` em `backend/src/auth/*.controller.ts`); login da seed (`organizador1@catraca.dev` / `organizador2@catraca.dev`, senha em `SEED_PASSWORD` — ver README, seção Credenciais) funciona |
| 4 | Sessão de participante não acessa rota de organizador | Logado como participante, `POST $API_URL/events` → 403 |
| 5 | Sessão de organizador não acessa "Meus ingressos" de outro papel indevidamente | `GET $API_URL/me/tickets` logado como organizador → 403 (rota é só de participante) — verificado em `test/me-purchases.e2e-spec.ts` (F04), não em `test/auth.e2e-spec.ts`: `/me/tickets` é uma rota de F04 (wave 5), e F01 é wave 1 — testar a combinação aqui prenderia uma feature a uma rota que só existe três waves depois. O mecanismo em si (`ParticipantGuard`, `backend/src/auth/role.guard.ts`) é de F01; o ponto de verificação HTTP é de quem dono da rota |

## Mapeamento critério → item

| Critério do PRD | Item(ns) |
|---|---|
| F01.C1 | 1, 2 |
| F01.C2 | 3 |
| F01.C3 | 4, 5 |
