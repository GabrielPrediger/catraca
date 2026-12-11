# F01 — Contas e Autenticação — Avaliação independente

**Veredito: APROVADA**

- **Data da avaliação:** 2026-11-27
- **Commit avaliado:** `ad0f69d` (feat(F01): contas e autenticação)
- **Ferramenta/modelo:** Claude Code — Claude Sonnet 5

> **Nota desta avaliação-02**: o relatório `avaliacao-01.md` desta feature foi aprovado sem registrar data, commit avaliado nem ferramenta/modelo. Em vez de editar o arquivo já commitado (o que violaria a regra de que nenhum relatório é alterado depois do commit que o criou), esta é uma avaliação nova, do mesmo avaliador independente, reafirmando o mesmo veredito e a mesma evidência do `avaliacao-01.md` para o mesmo commit — agora com os três campos que faltavam.

Avaliador independente (não participou da implementação desta feature). Metodologia: leitura do
enunciado original (R01–R13 + seção "Quem usa"), leitura de `spec.md`/`plano.md`/`contrato.md`,
leitura do código (`backend/src/auth/**`, `backend/src/db/**`), execução da suíte automatizada
contra Postgres nativo, e testes manuais (`curl`) tentando quebrar a implementação além do que o
jest já cobre.

## Itens do `contrato.md` verificados

| # | Item | Resultado |
|---|------|-----------|
| 1 | Cadastro de participante funciona (`POST /auth/signup` → 201 + cookie) | **OK** — confirmado via jest e via `curl` manual; cookie `catraca_session` sai `HttpOnly`, `SameSite=Lax`, `Max-Age=604800` (7 dias, bate com a spec) |
| 2 | Login de participante funciona, `GET /auth/me` retorna `role: "PARTICIPANT"` | **OK** |
| 3 | Organizadores só existem via seed; não há rota de cadastro de organizador | **OK, com ressalva de documentação** — não existe `POST /auth/organizers` nem qualquer rota de cadastro de organizador (`grep -ri organizer backend/src/auth/*.controller.ts` não acha rota de criação); login da seed funciona. **Porém**: o `contrato.md` cita o e-mail `organizador.a@catraca.test` e manda "ver README" para credenciais — nem esse e-mail nem um `README.md` existem no repositório. O e-mail real da seed é `organizador1@catraca.dev` / `organizador2@catraca.dev` (`backend/src/db/seed.ts:17-19`), senha `catraca123` (ou `SEED_PASSWORD`). Quem seguir o `contrato.md` ao pé da letra não encontra as credenciais — isso é uma divergência de documentação, não um bug de código (testado e funcionando com o e-mail real). |
| 4 | Participante logado não acessa rota de organizador (`POST /events` → 403) | **OK** |
| 5 | Organizador logado não acessa `GET /me/tickets` (rota de participante) → 403 | **OK** |

## Resultado real do jest

```
PASS test/events.e2e-spec.ts
PASS test/auth.e2e-spec.ts

Test Suites: 2 passed, 2 total
Tests:       9 passed, 9 total
Snapshots:   0 total
Time:        3.916 s
```

(4 dos 9 testes são do `auth.e2e-spec.ts`: C1 signup/login/me, C3 participante bloqueado em rota de
organizador, C3 organizador bloqueado em `/me/tickets`, e "sem sessão → 401".)

## Testes manuais adicionais (tentativas de quebrar)

Todos rodados contra a API de verdade (`ts-node src/main.ts`), banco `catraca_test` limpo:

1. **E-mail duplicado** — `POST /auth/signup` duas vezes com o mesmo e-mail e senha válida (≥6
   caracteres) → primeira `201`, segunda `409 {"error":"Conflict","message":"E-mail já
   cadastrado"}`. Correto (`auth.service.ts:44-50`).
2. **Senha errada no login** → `401 "Credenciais inválidas"`.
3. **E-mail inexistente no login** → também `401 "Credenciais inválidas"` (mesma mensagem genérica
   do caso de senha errada — bom: evita enumeração de e-mails cadastrados, embora isso não seja um
   critério do enunciado).
4. **Adulteração de papel via corpo da requisição** (`mass assignment`) — `POST /auth/signup` com
   `"role":"ORGANIZER"` no corpo → usuário criado como `PARTICIPANT` mesmo assim. O
   `ValidationPipe` global roda com `whitelist: true` (`backend/test/utils.ts:13` e
   `backend/src/main.ts:14-16`), que descarta qualquer campo fora do DTO antes de chegar no
   service — `role` nunca chega ao `AuthService.signup`, que sempre grava `'PARTICIPANT'`
   hardcoded (`auth.service.ts:55`). Não dá pra criar organizador por essa via.
5. **Login da seed real** (`organizador1@catraca.dev` / `catraca123`) → `200`, `role: "ORGANIZER"`.
   Confirma item 3 do contrato com o e-mail correto.
6. **Injeção de SQL no campo e-mail do login** (`x' OR 1=1--`) → barrado em `400` pelo
   `@IsEmail()` do `LoginDto` antes de qualquer query rodar; mesmo se passasse, todas as queries em
   `auth.service.ts` usam parâmetros (`$1`, `$2`, ...), nunca concatenação de string.
7. **Rota de cadastro de organizador tentada diretamente** (`POST /auth/signup/organizer`) →
   `404 Not Found` — rota realmente não existe.
8. Guard composto: `AuthGuard` roda antes de `OrganizerGuard`/`ParticipantGuard` em todas as rotas
   que os usam (`role.guard.ts` lê `req.user?.role`, que só existe depois do `AuthGuard` passar) —
   sem sessão, o 401 do `AuthGuard` dispara primeiro, nunca um 403 de guard de papel sobre usuário
   anônimo. Comportamento correto e testado.

Não foi encontrado nenhum bug de código nesta rodada. O único achado é a divergência de
documentação no item 3 (e-mail de exemplo no `contrato.md` não bate com a seed real, e falta o
`README.md` que o próprio `contrato.md` e o enunciado final pedem) — não bloqueia a aprovação da
feature em si, mas deveria ser corrigido antes da entrega final do projeto (o enunciado exige um
README com "Credenciais").

## Conclusão

Os 5 itens do contrato passam, a suíte automatizada passa (9/9), e as tentativas adicionais de
quebrar a implementação (duplicidade de e-mail, mass assignment de papel, enumeração de usuário,
injeção de SQL, rota inexistente de cadastro de organizador) não encontraram nenhuma falha de
comportamento. **Aprovada**, com a ressalva de documentação registrada acima (não é bloqueante).
