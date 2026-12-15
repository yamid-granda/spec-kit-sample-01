# Quickstart Validation Guide: TODO List Pagination

**Feature**: `specs/002-todo-list-pagination` | **Date**: 2026-12-15

This guide describes how to validate the feature end to end after implementation. It references
the contract and data model instead of duplicating them.

- Proposed contract: `specs/002-todo-list-pagination/contracts/openapi.yaml` (promote to canonical
  `contracts/openapi.yaml` as the first implementation step, before server/client/test code)
- Data model: `specs/002-todo-list-pagination/data-model.md`
- Spec: `specs/002-todo-list-pagination/spec.md`
- Existing application guide: `specs/001-todo-list/quickstart.md`

## Prerequisites

- Node.js 24 LTS and pnpm
- PostgreSQL 17 (local service or Docker container)
- Two empty databases: one for development/runtime, one for tests
- Environment variable `DATABASE_URL` for the API workspace pointing at the development database
- Environment variable `TEST_DATABASE_URL` for integration/contract tests
- No new Prisma migration is required; existing migrations from `001-todo-list` remain sufficient

## Setup

```bash
pnpm install
cp api/.env.example api/.env   # set DATABASE_URL if not already configured
pnpm --filter api prisma migrate deploy
cp specs/002-todo-list-pagination/contracts/openapi.yaml contracts/openapi.yaml
pnpm contract:lint             # validate updated OpenAPI 3.2.1 contract
pnpm contract:types            # regenerate API + web-app types from the contract
```

## Run locally

```bash
pnpm --filter api dev          # Express API on http://localhost:3000
pnpm --filter web-app dev      # Vite+ SPA (proxies /api to the API)
```

Open the SPA URL printed by Vite+. Design/test only mobile (e.g. 390×844) and desktop
(e.g. 1440×900) viewports; tablet and other viewports are out of scope.

## Quality gates

```bash
pnpm contract:lint             # validate OpenAPI 3.2.1 contract
pnpm contract:types            # regenerate contract types (verify no drift)
pnpm lint                      # Oxlint in api and web-app
pnpm fmt:check                 # Oxfmt check
pnpm typecheck                 # strict TypeScript check in both workspaces
pnpm test                      # Vitest unit/integration/contract/component tests
pnpm test:e2e                  # Playwright E2E (mobile + desktop projects)
```

## Validation scenarios

### 1. API contract smoke check (`GET /api/v1/todos`)

With the API running, seed enough TODOs to span multiple pages (for example 25 via the create
endpoint in a loop), then run:

```bash
BASE=http://localhost:3000/api/v1

# Default pagination -> 200 { items (<=10, newest first), total, limit: 10, offset: 0 }
curl -i "$BASE/todos"

# Custom page -> 200 slice with limit 5, offset 5 and matching metadata
curl -i "$BASE/todos?limit=5&offset=5"

# Maximum page size -> 200 with at most 100 items
curl -i "$BASE/todos?limit=100&offset=0"

# Invalid: above maximum, negative, non-integer -> 400 VALIDATION_ERROR, no TODO data
curl -i "$BASE/todos?limit=101"
curl -i "$BASE/todos?limit=-1"
curl -i "$BASE/todos?offset=-1"
curl -i "$BASE/todos?limit=1.5"
curl -i "$BASE/todos?offset=abc"

# Out-of-range starting position -> 200 empty items with accurate total/limit/offset
curl -i "$BASE/todos?offset=999"

# Empty list (after deleting all TODOs) -> 200 items [] total 0 limit 10 offset 0
curl -i "$BASE/todos"
```

Expected: every 200 response matches `PaginatedTodos` / `PaginationMetadata` in
`contracts/openapi.yaml`; every invalid request returns `400` matching `ErrorResponse` with
`error.code = "VALIDATION_ERROR"` and `fieldErrors` keyed by `limit`/`offset`; every TODO in the
newest-first order appears on exactly one page when paging through with a fixed dataset.

### 2. SPA paging flows (manual or Playwright)

1. **First page bounded (`/`)**: with more than 10 TODOs, only the first 10 newest TODOs are shown;
   the view displays current page (`Page 1 of N`), total TODO count, a disabled Previous control,
   and an enabled Next control. With fewer than 10 TODOs, controls indicate a single page and both
   navigation controls are disabled.
2. **Next / previous**: selecting Next shows the next slice in newest-first order and enables
   Previous; selecting Previous returns the preceding slice with no duplicates or missing TODOs.
   At the last page, Next is disabled. Page changes complete within 2 seconds (SC-006).
3. **Row actions**: on any page, each displayed row still shows exactly view, edit, and delete
   actions working as in `001-todo-list`; navigating to view/edit/delete and returning to the list
   shows a valid page reflecting changes (no stale or empty page).
4. **Add from a later page**: while on a later page, add a TODO; the list returns to the first page,
   shows the new newest TODO there, and the total count increases by one.
5. **Delete last TODO on last page**: on the last page containing exactly one TODO (with earlier
   pages non-empty), delete it from its delete page and return to the list; the user lands on the
   previous non-empty page showing its TODOs, not an empty page.
6. **Delete all TODOs**: the first page shows the explicit empty state (`No TODOs yet.` / empty
   message), total indicates zero, and Previous/Next controls are disabled.
7. **Stale page clamp**: if the total shrinks such that the remembered page no longer exists (for
   example through another client/API call), the list displays the last valid non-empty page, or an
   empty first page when no TODOs remain, with accurate page information.
8. **Empty vs failed load**: with an empty list the clear empty state is shown; when the API/storage
   is unreachable or returns an error, a clear error alert is shown, no stale rows or pagination
   controls are displayed, and the error is visibly different from the empty state.
9. **Viewports**: run paging/add/delete scenarios at mobile (390×844) and desktop (1440×900) in
   Playwright; pagination controls remain reachable, operable, and labeled at both viewports.

### 3. Persistence and ordering check

1. Add several TODOs and note their creation order.
2. Refresh the SPA (returns to first page) and restart the API.
3. Page through all pages: every persisted TODO appears exactly once in newest-created-first order
   with accurate total count, and deleted TODOs stay gone.
