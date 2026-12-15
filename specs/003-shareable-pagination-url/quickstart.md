# Quickstart Validation Guide: Shareable Pagination Configuration in the TODO List URL

**Feature**: `specs/003-shareable-pagination-url` | **Date**: 2026-12-15

This guide describes how to validate the feature end to end after implementation. It references the
contract and data model instead of duplicating them.

- URL query contract: `specs/003-shareable-pagination-url/contracts/url-query-contract.md`
- Data model: `specs/003-shareable-pagination-url/data-model.md`
- Spec: `specs/003-shareable-pagination-url/spec.md`
- Canonical OpenAPI contract (unchanged): `contracts/openapi.yaml`
- Existing pagination guide: `specs/002-todo-list-pagination/quickstart.md`

## Prerequisites

- Node.js 24 LTS and pnpm
- PostgreSQL 17 (local service or Docker container) with the existing `001-todo-list` migrations
  applied and `api/.env` configured (`DATABASE_URL`)
- `TEST_DATABASE_URL` configured for integration/contract tests
- No new Prisma migration or OpenAPI contract change is required
- Supported test viewports: mobile (390×844) and desktop (1440×900) only

## Setup

```bash
pnpm install
pnpm --filter api prisma migrate deploy   # existing migrations only
pnpm contract:lint                        # confirms canonical OpenAPI contract is valid/unchanged
pnpm contract:types                       # confirms generated types have no drift
```

## Run locally

```bash
pnpm --filter api dev          # Express API on http://localhost:3000
pnpm --filter web-app dev      # Vite+ SPA on http://localhost:5173
```

Open the SPA URL printed by Vite+. Seed enough TODOs to span multiple pages (for example 25 via
the Add TODO form or the API) before validating paging scenarios.

## Quality gates

```bash
pnpm contract:lint             # OpenAPI 3.2.1 contract validation
pnpm contract:types            # regenerated types must show no drift
pnpm lint                      # Oxlint in api and web-app
pnpm fmt:check                 # Oxfmt check
pnpm typecheck                 # strict TypeScript check in both workspaces
pnpm test                      # Vitest helper/contract/component/integration tests
pnpm test:e2e                  # Playwright E2E in mobile + desktop projects
```

## Validation scenarios

### 1. Shareable URL direct load and reload

1. With >20 TODOs seeded, open `http://localhost:5173/?limit=5&offset=5`.
2. Expected: the list displays 5 TODOs matching the newest-first slice for offset 5, page status
   `Page 2 of N` (based on total and limit 5), controls reflect the configured page, and the URL
   remains `/?limit=5&offset=5`.
3. Reload the page. Expected: same configuration and slice are shown; no reliance on prior in-page
   state.

### 2. Copied URL in a fresh session

1. Navigate to a later page via Next (for example `/?limit=10&offset=20`).
2. Copy the browser URL and open it in a new browser context/tab (or share with another user against
   the same stored TODOs).
3. Expected: the recipient sees the same pagination configuration, TODOs, page/total status, and
   control states.

### 3. Previous/Next and browser history

1. Open `/`. Expected: URL canonicalizes (via replace) to `/?limit=10&offset=0`; Page 1 of N shown.
2. Select Next twice. Expected: URL becomes `/?limit=10&offset=10` then `/?limit=10&offset=20`; the
   displayed TODOs match each URL and previous/next remain usable. Page change completes in under
   2 seconds.
3. Use browser Back. Expected: URL returns to `/?limit=10&offset=10` and the page 2 TODO slice is
   shown.
4. Use browser Forward. Expected: URL returns to `/?limit=10&offset=20` and the page 3 slice is
   shown.
5. With a custom page size (e.g. `/?limit=5&offset=10`), select Next and Previous. Expected:
   `offset` changes by 5 and `limit=5` is retained in the URL and request.

### 4. Invalid and non-canonical URL normalization

For each URL below, load it and confirm the page succeeds with no error state and the URL is
corrected (via history replace) to the canonical form:

| Open URL | Expected settled URL / effective behavior |
|----------|-------------------------------------------|
| `/?limit=101&offset=10` | `/?limit=10&offset=10` (invalid limit -> default 10; valid offset kept) |
| `/?limit=-1&offset=-5` | `/?limit=10&offset=0` |
| `/?limit=1.5&offset=abc` | `/?limit=10&offset=0` |
| `/?limit=&offset=10` | `/?limit=10&offset=10` |
| `/?limit=10&limit=20&offset=0` | `/?limit=10&offset=0` (repeated limit -> default) |
| `/?offset=10&offset=20` | `/?limit=10&offset=0` (repeated offset -> default) |
| `/?limit=010&offset=020` | `/?limit=10&offset=20` |
| `/?limit=0` | `/?limit=0&offset=0`; empty items with accurate total metadata and disabled controls |
| `/?limit=0&offset=20` | `/?limit=0&offset=0` |
| `/?foo=bar&limit=20&offset=10` | `/?foo=bar&limit=20&offset=10` (unrelated param preserved) |

Unrelated parameters such as `foo=bar` must survive normalization and Next/Previous updates.

### 5. Out-of-range offset and empty list

1. With 25 TODOs, open `/?limit=10&offset=999`. Expected: the last non-empty page (offset 20) is
   displayed and the URL is replaced to `/?limit=10&offset=20`.
2. With 0 TODOs (delete all), open `/?limit=10&offset=999`. Expected: empty first page shown,
   `offset=0` reflected in the URL (`/?limit=10&offset=0`), total 0, controls disabled.

### 6. Row actions preserve configured page URL

1. Open a configured later page, e.g. `/?limit=5&offset=10`.
2. Use View on a row. Expected: detail URL carries the list query string
   (`/todos/<id>?limit=5&offset=10`); selecting "Back to TODO list" returns to
   `/?limit=5&offset=10` with the same page displayed.
3. Repeat using Edit → Save and Edit → Cancel. Expected: returns to the same configured list page.
4. Repeat using Delete. Expected: returns to the configured list page; if the deleted TODO was the
   only item on the last page, the list clamps to the previous non-empty page and the URL updates to
   the effective offset (e.g. `/?limit=5&offset=5`). Deleting the only remaining TODO shows the
   empty first page with `offset=0` in the URL.

### 7. Add TODO with configured page size

1. Open a later page with a custom limit, e.g. `/?limit=5&offset=10`.
2. Add a TODO. Expected: the list shows the first page (`offset=0`) with `limit=5` preserved in the
   URL (`/?limit=5&offset=0`), the new newest TODO appears first, and the total increases by one.

### 8. Existing behavior and error states

1. Empty list: clear empty state, total zero, disabled controls, canonical URL still present.
2. Storage/API failure (e.g. intercept list requests to return 500): clear error alert shown, no
   stale rows or pagination controls, URL configuration preserved; Retry uses the current URL
   configuration and recovers.
3. Row action links, date formatting, newest-first ordering, loading indicator, and retry behavior
   remain otherwise unchanged.
4. Repeat key paging/URL scenarios in Playwright `mobile` (390×844) and `desktop` (1440×900)
   projects; controls remain reachable, operable, and labeled at both viewports.
