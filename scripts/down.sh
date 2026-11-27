#!/usr/bin/env bash
# Derruba tudo que o up.sh iniciou, incluindo o volume do Postgres (estado limpo pro próximo up).
set -euo pipefail
cd "$(dirname "$0")/.."

docker compose down -v
