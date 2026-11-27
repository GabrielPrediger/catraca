#!/usr/bin/env bash
# Sobe o produto inteiro a partir de um clone limpo: build + banco + migração de schema + seed.
# Único comando exigido pelo harness.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  cp .env.example .env
fi

docker compose up --build -d

echo "Subindo... aguardando a API responder em http://localhost:${API_PORT:-8000}"
for _ in $(seq 1 60); do
  if curl -fs "http://localhost:${API_PORT:-8000}/vitrine/events" > /dev/null 2>&1; then
    echo "Catraca no ar: API em http://localhost:${API_PORT:-8000}, Web em http://localhost:${WEB_PORT:-3000}"
    exit 0
  fi
  sleep 2
done

echo "A API não respondeu a tempo — confira 'docker compose logs api'." >&2
exit 1
