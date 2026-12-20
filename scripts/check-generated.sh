#!/usr/bin/env bash
set -euo pipefail

npm run generate

changes="$(git status --porcelain -- api frontend/src/api/generated)"

if [ -n "$changes" ]; then
  echo "$changes"
  echo "Сгенерированные артефакты не совпадают с закоммиченными. Запустите mise run generate и закоммитьте результат." >&2
  exit 1
fi
