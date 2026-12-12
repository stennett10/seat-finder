#!/usr/bin/env bash
set -Eeuo pipefail

REPO_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
COMPOSE=(docker compose -f "$REPO_DIR/compose.yaml")

echo "Validating Compose configuration..."
"${COMPOSE[@]}" config -q

echo "Building and restarting SeatFinder..."
"${COMPOSE[@]}" up -d --build --remove-orphans

echo "Waiting for the service health check..."
container_id="$("${COMPOSE[@]}" ps -q seatfinder)"
if [[ -z "$container_id" ]]; then
  echo "SeatFinder container was not created." >&2
  exit 1
fi

for _ in $(seq 1 30); do
  status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$container_id" 2>/dev/null || true)"
  case "$status" in
    healthy)
      echo "SeatFinder is healthy."
      "${COMPOSE[@]}" ps
      exit 0
      ;;
    unhealthy)
      echo "SeatFinder failed its health check." >&2
      "${COMPOSE[@]}" logs --tail=100 seatfinder >&2 || true
      exit 1
      ;;
  esac
  sleep 2
done

echo "Timed out waiting for SeatFinder to become healthy." >&2
"${COMPOSE[@]}" ps >&2 || true
"${COMPOSE[@]}" logs --tail=100 seatfinder >&2 || true
exit 1
