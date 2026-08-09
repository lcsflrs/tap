#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "WARNING: db:reset is destructive — it removes the tap_pg_data Docker volume and all local database data."
echo "Press Ctrl+C within 5 seconds to abort..."
sleep 5

echo "==> stopping compose and removing volumes"
docker compose down -v

echo "==> starting postgres and rabbitmq"
docker compose up -d --wait postgres rabbitmq

echo "==> applying migrations"
bash scripts/db-migrate.sh

echo "==> db:reset complete"
