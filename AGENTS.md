# AGENTS.md — Catraca

Porta de entrada para qualquer agente (ou pessoa) trabalhando neste repositório. Se a sua
ferramenta lê outro arquivo (`CLAUDE.md`, etc.), ele deve só apontar pra este.

## Comandos

- **Subir tudo** (clone limpo → produto acessível, com seed): `./scripts/up.sh`
- **Derrubar tudo**: `./scripts/down.sh`
- **Rodar os gates** (testes automatizados, Postgres efêmero isolado): `./scripts/gates.sh`
- **Rodar o validador do curso**: ver "Fluxo do avaliador" no enunciado original (preservado em
  `docs/enunciado-original.md`) — não há um único script porque o fluxo é majoritariamente `curl`
  manual, propositalmente.

## Mapa dos artefatos

- `docs/PRD.md` — PRD: features, grafo de dependências, waves, critérios de aceite.
- `features/F0X-*/` — por feature: `spec.md` (decisões técnicas), `plano.md` (etapas),
  `contrato.md` (itens verificáveis), `relatorios/` (avaliações independentes).
- `docs/state.json` — estado do projeto (status de cada feature + caminho do relatório mais
  recente).
- `backend/` — NestJS + `pg` (SQL puro) + PostgreSQL (API). Ver `docs/decisoes/sem-prisma.md`.
- `frontend/` — Next.js + Tailwind (vitrine, meus ingressos, área de organizador).
- `docker-compose.yml` / `docker-compose.test.yml` — harness de execução e de testes.

## Regras do projeto

- `dados/` deste desafio não existe como pasta separada — os dados iniciais são só o que a seed
  cria (`backend/src/db/seed.ts`: 2 organizadores + 1 participante, idempotente via
  `ON CONFLICT DO NOTHING`), sem arquivo fixture externo. Não altere a seed sem atualizar
  `docs/PRD.md` e o README.
- Quem implementa uma feature NÃO avalia a própria feature — ver `features/F0X-*/relatorios/`.
- `GATEWAY_FAST_MODE=true` só em ambiente de teste/dev — nunca no modo padrão (o que o avaliador
  usa não deve ter essa variável setada).
- Toda regra de negócio nova precisa citar o `R0X` do enunciado original a que corresponde.
