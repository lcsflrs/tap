#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

POSTGRES_HOST="${POSTGRES_HOST:-localhost}"
POSTGRES_PORT="${POSTGRES_PORT:-5432}"
POSTGRES_USER="${POSTGRES_USER:-postgres}"
POSTGRES_DB="${POSTGRES_DB:-tap}"

DEFAULT_ORDER_URL="postgresql://${POSTGRES_USER}:postgres@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=orders"
DEFAULT_PAYMENT_URL="postgresql://${POSTGRES_USER}:postgres@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=payment"
DEFAULT_INVENTORY_URL="postgresql://${POSTGRES_USER}:postgres@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=inventory"
DEFAULT_AUTH_URL="postgresql://${POSTGRES_USER}:postgres@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=auth"
DEFAULT_PARTNER_URL="postgresql://${POSTGRES_USER}:postgres@${POSTGRES_HOST}:${POSTGRES_PORT}/${POSTGRES_DB}?schema=partner"

DATABASE_URL_ORDER="${DATABASE_URL_ORDER:-$DEFAULT_ORDER_URL}"
DATABASE_URL_PAYMENT="${DATABASE_URL_PAYMENT:-$DEFAULT_PAYMENT_URL}"
DATABASE_URL_INVENTORY="${DATABASE_URL_INVENTORY:-$DEFAULT_INVENTORY_URL}"
DATABASE_URL_AUTH="${DATABASE_URL_AUTH:-$DEFAULT_AUTH_URL}"
DATABASE_URL_PARTNER="${DATABASE_URL_PARTNER:-$DEFAULT_PARTNER_URL}"

wait_for_postgres() {
  local attempts=30
  local i=1
  echo "==> waiting for postgres at ${POSTGRES_HOST}:${POSTGRES_PORT}..."
  while [ "$i" -le "$attempts" ]; do
    if command -v pg_isready >/dev/null 2>&1; then
      if pg_isready -h "$POSTGRES_HOST" -p "$POSTGRES_PORT" -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
        echo "==> postgres is ready"
        return 0
      fi
    elif docker compose exec -T postgres pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
      echo "==> postgres is ready (via docker compose)"
      return 0
    fi
    sleep 1
    i=$((i + 1))
  done
  echo "error: postgres not ready after ${attempts}s" >&2
  return 1
}

run_migrate() {
  local service="$1"
  local database_url="$2"
  echo "==> ${service}: prisma migrate deploy"
  (
    cd "repos/${service}"
    DATABASE_URL="$database_url" bunx prisma migrate deploy
  )
}

if [ "${POSTGRES_SKIP_WAIT:-false}" = "true" ]; then
  echo "==> skipping postgres wait (POSTGRES_SKIP_WAIT)"
else
  wait_for_postgres
fi

run_migrate order "$DATABASE_URL_ORDER"
run_migrate payment "$DATABASE_URL_PAYMENT"
run_migrate inventory "$DATABASE_URL_INVENTORY"
run_migrate auth "$DATABASE_URL_AUTH"
run_migrate partner "$DATABASE_URL_PARTNER"
echo "==> all migrations applied"
