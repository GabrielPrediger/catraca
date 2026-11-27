# F01 — Plano

1. Schema SQL (`backend/src/db/schema.sql`): tabela `users` (id, name, email único, password_hash,
   role, created_at).
2. Módulo `auth`: `AuthService` (hash/verify senha, assinar/verificar JWT), `AuthController`
   (`POST /auth/signup`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`).
3. `AuthGuard`, `OrganizerGuard`, `ParticipantGuard` como guards reutilizáveis do Nest.
4. Seed (`scripts/seed.ts`): cria organizador A, organizador B e um participante, com senha
   conhecida documentada no README; idempotente (upsert por e-mail).
5. Frontend: páginas `/login` e `/cadastro`, e um hook `useSession()` que lê `/auth/me`.
6. Testes automatizados: signup, login com senha errada, acesso a rota de organizador sem sessão,
   acesso de participante a rota de organizador (403).
