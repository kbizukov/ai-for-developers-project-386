#!/usr/bin/env bash
# Собирает образы и проверяет, что контейнеры поднимаются и бэкенд отвечает на /api/health.
set -euo pipefail

cd "$(dirname "$0")/.."

project="calendar-smoke"
cleanup() { docker compose -p "$project" down --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker compose -p "$project" up --build --wait --wait-timeout 120 -d

curl --fail --silent --show-error http://localhost:3000/api/health
echo
curl --fail --silent --show-error --output /dev/null http://localhost:3000/
curl --fail --silent --show-error --output /dev/null http://localhost:3000/owner
echo
echo "docker smoke: ok"
