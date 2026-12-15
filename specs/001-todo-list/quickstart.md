# Quickstart Validation Guide: TODO List Application

**Feature**: `specs/001-todo-list` | **Date**: 2026-12-15

This guide describes how to run and validate the feature end to end after implementation. It
references the contract and data model instead of duplicating them.

- Contract: `specs/001-todo-list/contracts/openapi.yaml` (canonical copy at
  `contracts/openapi.yaml`)
- Data model: `specs/001-todo-list/data-model.md`
- Spec: `specs/001-todo-list/spec.md`

## Prerequisites

- Node.js 24 LTS and pnpm
- PostgreSQL 17 (local service or Docker container)
- Two empty databases: one for development/runtime, one for tests
- Environment variable `DATABASE_URL` for the API workspace pointing at the development database
- Environment variable `TEST_DATABASE_URL` for integration/contract tests

## Setup

```bash
pnpm install
cp api/.env.example api/.env   # set DATABASE_URL
pnpm --filter api prisma migrate deploy
pnpm contract:types            # regenerate API types from contracts/openapi.yaml
```

## Run locally

```bash
pnpm --filter api dev          # Express API on http://localhost:3000
pnpm --filter web-app dev      # Vite+ SPA (proxies /api to the API)
```

Open the SPA URL printed by Vite+. Only test/design for mobile (e.g. 390×844) and desktop
(e.g. 1440×900) viewports; tablet and other viewports are out of scope.

## Quality gates

```bash
pnpm contract:lint             # validate OpenAPI 3.2.1 contract
pnpm lint                      # Oxlint in api and web-app
pnpm fmt:check                 # Oxfmt check
pnpm typecheck                 # strict TypeScript check in both workspaces
pnpm test                      # Vitest unit/integration/contract tests
pnpm test:e2e                  # Playwright E2E (mobile + desktop projects)
```

## Validation scenarios

### 1. Contract smoke check (API)

With the API running, verify the operations in `contracts/openapi.yaml`:

```bash
BASE=http://localhost:3000/api/v1

# Add -> 201 with id, description, createdAt, updatedAt
curl -i -X POST "$BASE/todos" -H 'Content-Type: application/json' \
  -d '{"description":"  Buy milk  "}'

# Reject whitespace-only -> 400 VALIDATION_ERROR
curl -i -X POST "$BASE/todos" -H 'Content-Type: application/json' \
  -d '{"description":"   "}'

# List -> 200 array, newest first
curl -i "$BASE/todos"

# View -> 200 single TODO (use id from create)
curl -i "$BASE/todos/<todo-id>"

# Update -> 200, description changed, createdAt unchanged, updatedAt refreshed
curl -i -X PATCH "$BASE/todos/<todo-id>" -H 'Content-Type: application/json' \
  -d '{"description":"Buy oat milk"}'

# Delete -> 204, then GET returns 404 NOT_FOUND
curl -i -X DELETE "$BASE/todos/<todo-id>"
curl -i "$BASE/todos/<todo-id>"
```

Expected: responses match the schemas in `contracts/openapi.yaml`; only `description`,
`createdAt`, and `updatedAt` are user-facing data; stored descriptions have no leading/trailing
whitespace.

### 2. SPA flows (manual or Playwright)

1. **List view (`/`)**: add TODOs; each row shows description, creation date, updated date, and an
   actions column with exactly view, edit, delete. Empty or whitespace-only submission shows
   validation feedback and creates nothing.
2. **View (`/todos/:id`)**: selecting view navigates within the SPA (no full browser reload) to a
   read-only page showing description, creation date, updated date, and a link back to the list.
3. **Edit (`/todos/:id/edit`)**: description is prefilled; saving a valid change returns to the
   list with the new description, unchanged creation date, and refreshed updated date; cancel
   discards changes; empty description shows validation feedback and keeps old value.
4. **Delete (`/todos/:id/delete`)**: selecting delete opens a confirmation page; confirm removes
   the TODO and returns to the list; cancel keeps it; direct refresh of the delete page still
   shows the TODO.
5. **Persistence**: refresh the page or restart the API; added/updated TODOs remain, deleted TODOs
   stay gone.
6. **Not found**: open `/todos/<nonexistent-id>`, `/todos/<nonexistent-id>/edit`, or
   `/todos/<nonexistent-id>/delete`; a clear not-found page with a link back to the list appears.
7. **Direct URL / history**: refresh and use browser back/forward on each action page; pages load
   correctly with no API errors.
8. **Viewports**: run scenarios at mobile (390×844) and desktop (1440×900) in Playwright; all
   actions are usable and the actions column is accessible at both.

### 3. Persistence check

1. Add a TODO through the SPA.
2. Stop and restart the API process.
3. Refresh the SPA: the TODO remains with identical description, creation date, and updated date.
4. Delete it, restart the API, refresh: it does not reappear.
