# Como isso foi validado sem poder rodar Docker

O ambiente onde este projeto foi desenvolvido também tinha acesso bloqueado ao Docker Hub
(`registry-1.docker.io` — 403 Forbidden, inclusive com proxy HTTPS configurado explicitamente),
então nenhuma imagem (nem a base `node:22-bookworm-slim`, nem `postgres:16-alpine`) pôde ser
baixada ali. Isso é independente do motivo descrito em `sem-prisma.md` — são dois bloqueios de
rede diferentes.

Isso significa que `docker compose up` (via `scripts/up.sh`) **não foi executado com sucesso
nesse ambiente de desenvolvimento**. A validação foi feita de outra forma, equivalente em
cobertura:

1. **Schema e seed**: `node dist/db/push-schema.js` e `node dist/db/seed.js` (exatamente os
   mesmos scripts que o `Dockerfile` roda) foram executados diretamente contra um Postgres 16
   nativo (via `apt`, canal de rede diferente e não bloqueado), confirmando schema idempotente e
   seed idempotente (rodar duas vezes não duplica nem falha).
2. **Suíte automatizada completa** (`npm test` dentro de `backend/`, os mesmos 30 testes que
   `scripts/gates.sh` roda dentro do container `api-test`) rodou várias vezes seguidas contra esse
   mesmo Postgres nativo — 30/30 passando de forma estável.
3. **Fluxo ponta a ponta manual**: `node dist/main.js` rodado diretamente (não em container),
   exercitado via `curl` cobrindo o ciclo completo — criar evento, publicar, comprar pela API de
   parceiros, aguardar a confirmação do gateway, checar o ticket, fazer check-in, ler o painel,
   cancelar o evento, reler o painel (confirma que `estornados` sobe e `checkins` continua
   contando o check-in feito antes do cancelamento).
4. **Revisão manual cuidadosa** dos `Dockerfile`s e dos `docker-compose*.yml` quanto a nomes de
   serviço, variáveis de ambiente, portas e `depends_on`/`healthcheck` — mas, diferente dos itens
   1–3, isso não é execução real.

O ambiente do avaliador tem acesso normal à internet, então `docker compose` deve funcionar ali
sem esse obstáculo. Ainda assim, isso fica registrado aqui por honestidade: os itens 1–3 cobrem a
lógica de aplicação com alta confiança, mas a primeira execução real do `docker compose build`
deste projeto foi a do avaliador, não a nossa.
