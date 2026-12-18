# Инструкции для агентов

- Структура: `frontend/` (Vue 3 + Vite + shadcn-vue), `backend/` (Hono). Общий `package-lock.json`, npm workspaces.
- Проверки: `mise run check`. Фикс безопасных правил: `mise run fix`. Не запускать `knip --fix`.
- Коммиты: Conventional Commits, subject на английском, заголовок ≤100 символов без точки.
- Docker: контекст сборки — корень репозитория (`docker compose build`).
- Не редактировать `.github/workflows/hexlet-check.yml`.
