# F01 — Contas e Autenticação — Spec

## Decisões técnicas

- Dois papéis apenas: `PARTICIPANT` e `ORGANIZER`, validados por `CHECK (role IN (...))` na coluna
  `role` da tabela `users` (ver `docs/decisoes/sem-prisma.md` — sem enum nativo de ORM aqui).
- Senha com `bcrypt` (custo 10). Sessão via JWT assinado (`JWT_SECRET`), em cookie `httpOnly`
  `catraca_session`, válido por 7 dias. Sem refresh token — fora de escopo neste desafio.
- Cadastro de participante é a única forma de criar `User` pelo produto. Contas de organizador só
  existem via seed (`scripts/seed.ts`), nunca por rota HTTP — não existe `POST /auth/organizers`.
- Guard `AuthGuard` (NestJS) lê o cookie, valida o JWT e injeta `req.user = { id, role }`.
  `OrganizerGuard` e `ParticipantGuard` compõem sobre `AuthGuard` e checam o papel.
- Login é uma única rota (`POST /auth/login`) para os dois papéis — o papel vem do `User`
  encontrado pelo e-mail, não do que o cliente alega.

## Contratos internos (consumidos por outras features)

- `req.user.id` e `req.user.role`, disponíveis em qualquer rota atrás de `AuthGuard` — é o que F02
  usa para saber de quem é o evento que está sendo criado/editado, e F04 usa para saber de quem é
  "Meus ingressos".
