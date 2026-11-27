#!/usr/bin/env bash
# Roda os testes automatizados do projeto (backend) contra um Postgres efêmero, isolado do
# ambiente de desenvolvimento (docker-compose.yml). Sai com o código de saída dos testes.
set -euo pipefail
cd "$(dirname "$0")/.."

set +e
docker compose -f docker-compose.test.yml up --build \
  --abort-on-container-exit --exit-code-from api-test
code=$?
set -e

docker compose -f docker-compose.test.yml down -v

exit $code
