#!/usr/bin/env bash
# Manual verification of US-11 acceptance criterion 7:
#   Drop Postgres mid-processing of payment.approved, restore it, and
#   confirm the order converges to COMPLETED via consumer retry.
#
# Prerequisites:
#   - bun run dev:up && bun run db:migrate
#   - bun run dev:all (order, payment, inventory, api-gateway at least)
#   - jq and curl available
#
# Usage:
#   bash scripts/verify-dlq.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

ORDER_GQL="${ORDER_GRAPHQL_URL:-http://localhost:4002/graphql}"
GATEWAY_GQL="${API_GATEWAY_GRAPHQL_URL:-http://localhost:4001/graphql}"

echo "==> Creating an order via api-gateway"
CREATE_RESP="$(curl -sS "$GATEWAY_GQL" \
  -H 'content-type: application/json' \
  -d '{"query":"mutation { createOrder(input: { customerId: \"verify-dlq\", items: [{ shopProduct: { id: \"p1\", name: \"Widget\", priceInCents: 1000 }, quantity: 1 }] }) { id status } }"}')"
ORDER_ID="$(echo "$CREATE_RESP" | jq -r '.data.createOrder.id // empty')"
if [[ -z "$ORDER_ID" ]]; then
  echo "Failed to create order: $CREATE_RESP" >&2
  exit 1
fi
echo "    orderId=$ORDER_ID"

echo "==> Waiting until order leaves CREATED (saga started)..."
for _ in $(seq 1 30); do
  STATUS="$(curl -sS "$ORDER_GQL" \
    -H 'content-type: application/json' \
    -d "{\"query\":\"query { orderById(id: \\\"$ORDER_ID\\\") { status } }\"}" \
    | jq -r '.data.orderById.status // empty')"
  if [[ "$STATUS" != "CREATED" && -n "$STATUS" ]]; then
    echo "    status=$STATUS"
    break
  fi
  sleep 0.5
done

echo "==> Pausing Postgres (docker compose pause postgres) to force handler failure"
docker compose pause postgres
echo "    Waiting ~8s so payment.approved (or next step) hits a dead DB and enters retry..."
sleep 8

echo "==> Unpausing Postgres"
docker compose unpause postgres
# Give Postgres a moment to accept connections again.
sleep 2

echo "==> Polling for COMPLETED (retry budget default ≈ 5m35s; fast ≈ 21s)"
DEADLINE=$((SECONDS + 90))
FINAL=""
while (( SECONDS < DEADLINE )); do
  FINAL="$(curl -sS "$ORDER_GQL" \
    -H 'content-type: application/json' \
    -d "{\"query\":\"query { orderById(id: \\\"$ORDER_ID\\\") { status } }\"}" \
    | jq -r '.data.orderById.status // empty')"
  echo "    status=$FINAL"
  if [[ "$FINAL" == "COMPLETED" || "$FINAL" == "FAILED" ]]; then
    break
  fi
  sleep 2
done

DEPTH="$(curl -sS "$ORDER_GQL" \
  -H 'content-type: application/json' \
  -d '{"query":"query { health { dlqDepth status } }"}' \
  | jq -r '.data.health.dlqDepth')"
echo "==> order health.dlqDepth=$DEPTH"

if [[ "$FINAL" == "COMPLETED" ]]; then
  echo "PASS: order reached COMPLETED after Postgres outage (retry recovered)."
  exit 0
fi

echo "FAIL: expected COMPLETED, got '${FINAL:-<empty>}'. Check RabbitMQ management (:15672) for tap-eda.dlq and retry queues." >&2
exit 1
