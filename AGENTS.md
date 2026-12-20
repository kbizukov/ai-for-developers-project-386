# Инструкции для агентов

Установка, команды, Docker и запуск тестов описаны в `README.md`. Команды здесь не дублируются.

## Устройство

- npm workspaces: `frontend/` (Vue 3 + Vite, алиас `@/` → `frontend/src`) и `backend/` (Hono). Backend запускается без сборки: `node backend/src/index.ts`.
- Один `package-lock.json` в корне. Dev-инструменты (oxlint, oxfmt, commitlint, knip, stylelint) стоят в корне, runtime-зависимости — в workspace.
- API описан в `api/main.tsp` (TypeSpec), клиент для фронтенда генерирует orval. Генерация: `mise run generate`, проверка, что закоммиченные артефакты совпадают с генерацией: `mise run generate:check`.

## Правила, которых нет в коде

- Коммитить через `mise exec -- git commit`. Хуки hk не видят инструменты mise без этого, и `commit-msg`/`pre-commit` падают.
- Коммиты и `git push` только с подтверждения пользователя. Не править `.github/workflows/hexlet-check.yml`.
- В `main` не пушить. Изменения идут веткой и pull request, PR сливается в `main`, затем локально `git pull` в `main`.
- Правила бронирования (окно, рабочие часы, шаг, пересечения) проверяет только сервер. Проверка на фронтенде не защищает API: прямой запрос создаст запись. Каждое правило покрыто тестом на сервере.
- Фронтенд обращается к API только через клиент, сгенерированный orval из `api/openapi.yaml`. Рукописные `fetch` к `/api` запрещены.
- Изменение контракта идёт в таком порядке: правка `api/main.tsp`, генерация `api/openapi.yaml` и клиента, затем код backend и frontend.
- Генерируемые артефакты коммитятся: `api/openapi.yaml` и клиент orval в `frontend/src/api/generated/**`. Их нельзя править руками, правка делается в `api/main.tsp` или в конфиге генерации, затем генерация заново.
- CI повторяет генерацию из чистого состояния и падает, если `git status --porcelain` показывает изменения, включая новые файлы. Так закоммиченные артефакты всегда совпадают с `api/main.tsp`.
- Общая команда `mise run verify` запускает линтер, проверку типов, API-тесты и браузерный тест. CI запускает её вместе с `mise run check`.
- Браузерный тест работает с запущенным приложением и не подменяет ответы API бронирования. Зелёный тест главной страницы из каркаса этого не подтверждает.
- Коммиты по Conventional Commits, subject на английском, заголовок до 100 символов без точки (`.commitlintrc.json`).
- Каждый коммит ссылается на тикет, над которым он сделан: в футере строка `Refs #<номер>` (например, `Refs #6`). Коммит без тикета допустим только для изменений вне тикетов, например правок `AGENTS.md`.
- Заголовок и описание pull request пишутся на английском, независимо от языка переписки с пользователем.
- Обсуждения с пользователем ведутся на русском языке.
- `knip --fix` не запускать.
- ESLint не ловит неиспользуемые переменные: `eslint-plugin-oxlint` отключает эти правила и их покрывает oxlint.
- Сгенерированный shadcn-код (`frontend/src/components/ui/**`, `frontend/src/lib/utils.ts`, `frontend/src/assets/main.css`) исключён из линтеров. Новые компоненты добавлять через `shadcn-vue add`, а не править вручную.
- Сгенерированный клиент `frontend/src/api/generated/**` исключён из ESLint и knip.
- Настройки knip дублируются: корневой `knip.json` (секция `workspaces`), `frontend/knip.json`, `backend/knip.json`. Менять их вместе.
- `osv-scanner.toml` — baseline с `ignoreUntil = 2027-03-18`. Новое исключение добавлять только с `reason`.
- Контекст сборки Docker — корень репозитория, compose-проект называется `calendar-booking`.

## Agent skills

### Issue tracker

GitHub Issues в `kbizukov/ai-for-developers-project-386`, через `gh`. См. `docs/agents/issue-tracker.md`.

### Triage labels

Стандартные метки: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. См. `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` и `docs/adr/` в корне (создаются по мере необходимости). См. `docs/agents/domain.md`.
