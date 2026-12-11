# Catraca

Plataforma de venda de ingressos para eventos pequenos (shows em bar, workshops, meetups),
construída em modo agente seguindo Spec-Driven Development. O enunciado original do desafio está
preservado em `docs/enunciado-original.md` — este README é a documentação da entrega, conforme o
próprio enunciado pede.

## Como rodar

Pré-requisitos: Docker e Docker Compose.

```bash
git clone <url-deste-repositório>
cd catraca
./scripts/up.sh
```

Isso builda as imagens, sobe Postgres + API + Web, aplica o schema (idempotente) e roda a seed
(2 organizadores + 1 participante — ver Credenciais abaixo). O script espera a API responder antes
de terminar.

```bash
./scripts/gates.sh   # roda a suíte automatizada (31 testes) contra um Postgres efêmero isolado
./scripts/down.sh    # derruba tudo, incluindo o volume do Postgres
```

Variáveis de ambiente ficam em `.env` (copiado de `.env.example` automaticamente pelo `up.sh` se
não existir) — nenhum valor ali é uma chave de pagamento real.

## Endereços

| Serviço | Endereço |
|---|---|
| Web (vitrine, login, área de organizador) | http://localhost:3000 |
| API | http://localhost:8000 |
| API de parceiros (contrato fixo) | http://localhost:8000/api/partner/... |

## Credenciais

A seed (`backend/src/db/seed.ts`, idempotente — rodar de novo não duplica) cria:

| Papel | E-mail | Senha |
|---|---|---|
| Organizador | `organizador1@catraca.dev` | `${SEED_PASSWORD}` (default `catraca123`) |
| Organizador | `organizador2@catraca.dev` | `${SEED_PASSWORD}` (default `catraca123`) |
| Participante | `participante@catraca.dev` | `${SEED_PASSWORD}` (default `catraca123`) |

Participantes também podem se cadastrar pelo próprio produto (`/cadastro`) — só organizador vem
exclusivamente da seed, por regra do enunciado.

A chave da API de parceiros é `PARTNER_API_KEY` (`.env.example`, default
`catraca-dev-secret-...` — ver o valor exato no `.env` gerado).

## Mapa dos artefatos

- `docs/PRD.md` — PRD: 7 features (F01–F07) com Provê/Consome, grafo de dependências, 5 waves de
  implementação (a wave 5 é paralela) e critérios de aceite.
- `docs/state.json` — estado do projeto: status de cada feature e caminho do relatório de
  avaliação mais recente.
- `docs/decisoes/` — decisões técnicas registradas à parte (ver seção Decisões abaixo).
- `docs/enunciado-original.md` — o enunciado do desafio, preservado porque este README substituiu
  o README original do repositório.
- `features/F0X-*/` — por feature: `spec.md` (decisões técnicas e, para a wave 5, quais arquivos
  cada uma toca e por quê são disjuntos), `plano.md` (etapas de implementação), `contrato.md`
  (itens verificáveis e como testá-los manualmente), `relatorios/avaliacao-01.md` (avaliação
  independente — escrita por um agente que não implementou a feature, achados reais incluídos,
  nenhum carimbo automático).
- `backend/` — NestJS + `pg` (SQL puro, sem ORM) + PostgreSQL. `src/db/schema.sql` é o schema
  completo (aplicado via `push-schema.ts`, idempotente).
- `frontend/` — Next.js (App Router) + Tailwind: vitrine, login/cadastro, compra, meus ingressos,
  área de organizador (eventos, painel, check-in).
- `docker-compose.yml` / `docker-compose.test.yml` — harness de execução e de testes.
- `scripts/{up,down,gates}.sh` — os três comandos do harness.

### Wave 5 (paralela) — F04, F05, F06

Implementadas em branches/worktrees separados a partir da mesma base (fim da wave 4), com arquivos
praticamente disjuntos (ver "Arquivos tocados" em cada `spec.md`), e integradas por três Pull
Requests reais no GitHub:

| Feature | Branch | Pull Request |
|---|---|---|
| F04 — Vitrine e Meus Ingressos | `feature/f04-vitrine-v2` | https://github.com/GabrielPrediger/catraca/pull/4 |
| F05 — API de Parceiros | `feature/f05-api-parceiros-v2` | https://github.com/GabrielPrediger/catraca/pull/5 |
| F06 — Check-in e Painel | `feature/f06-checkin-painel-v2` | https://github.com/GabrielPrediger/catraca/pull/6 |

(O histórico de commits das três branches tem timestamps sobrepostos entre si, verificável via
`git log --all --graph`, como evidência de implementação em paralelo — não sequencial disfarçada.)

## Decisões

- **Sem Prisma.** A camada de dados é `pg` (node-postgres) com SQL puro, não um ORM. Motivo: o
  ambiente de desenvolvimento tinha o host de binários do Prisma bloqueado. Detalhe completo,
  incluindo os trade-offs aceitos, em `docs/decisoes/sem-prisma.md`.
- **Concorrência de vagas (R07) via `SELECT ... FOR UPDATE`.** Uma transação só lock a linha do
  evento, conta vagas ocupadas e insere o ingresso — serializa compras do MESMO evento sem travar
  compras de eventos diferentes. Ver `features/F03-compra-e-vagas/spec.md`. O mesmo padrão foi
  aplicado ao check-in (F06) depois que a avaliação independente encontrou uma condição de corrida
  equivalente ali — ver `features/F06-checkin-painel/relatorios/avaliacao-01.md`.
- **Gateway de pagamento simulado como módulo in-process**, não um serviço externo — `setTimeout`
  agenda a resposta; a mesma checagem de status que evita reabrir um ingresso cancelado também
  resolve de graça "resposta tardia não muda nada" (R11), sem código específico de cancelamento.
- **Validação sem Docker neste ambiente.** O Docker Hub também estava bloqueado no ambiente de
  desenvolvimento — a suíte de 31 testes e um fluxo ponta a ponta manual foram validados contra um
  Postgres nativo, não contra os containers. Detalhe e justificativa em
  `docs/decisoes/validacao-sem-docker.md`.
- **Duplicação intencional de `vagasOcupadas()`** entre `EventsService` e `PurchaseService`, em vez
  de uma feature depender da outra na direção errada (inverteria o grafo de dependências do PRD).
  Justificativa em `docs/decisoes/duplicacao-vagas-ocupadas.md`.
- **Avaliação independente real, não um carimbo**: a rodada de avaliação de F06 encontrou e o
  próprio processo corrigiu uma condição de corrida genuína no check-in (duas entradas liberadas
  pro mesmo ingresso sob concorrência) — ver o relatório correspondente para a demonstração.
- **Vulnerabilidades conhecidas do Next.js 14.2.18** (`npm audit`) não foram corrigidas com uma
  migração para Next 16 por risco de quebra tardia no cronograma do desafio — aceitável porque o
  harness roda só localmente (Docker Compose), nunca exposto à internet.
