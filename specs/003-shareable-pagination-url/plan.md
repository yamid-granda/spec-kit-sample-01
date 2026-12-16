# Implementation Plan: Shareable Pagination Configuration in the TODO List URL

**Branch**: `003-shareable-pagination-url` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-shareable-pagination-url/spec.md`

**Note**: This plan follows the Spec Kit `/speckit.plan` workflow and the project constitution
(v2.1.0). The API contract (`contracts/openapi.yaml`) already defines the standard pagination query
parameters `limit` and `offset`; no backend or OpenAPI schema change is required. This feature makes
the browser URL for the TODO list page the source of truth for that same pagination configuration,
using the exact OpenAPI parameter names, and documents the URL query contract in this feature's
`contracts/` directory.

## Summary

Make the TODO list page reflect its pagination configuration in the browser URL using the OpenAPI
contract query parameter names `limit` (page size, default 10, maximum 100) and `offset` (starting
position, default 0). Opening, reloading, or sharing a TODO list URL restores the same page size and
page slice; previous/next navigation and browser back/forward keep the URL and list synchronized;
invalid or out-of-range values are normalized to effective canonical values and reflected in the
URL; unrelated query parameters are preserved. The in-memory list offset module is replaced by URL
derivation so URLs are shareable across sessions. Row action links and return paths preserve the
list query string so view/edit/delete flows keep the user's configured page, while existing add and
delete clamping rules update the URL to the effective page. The API, Prisma schema, generated
OpenAPI types, and pagination response envelope are unchanged. Automated coverage is extended across
Vitest helper/component tests and Playwright E2E tests at mobile and desktop viewports.

## Technical Context

**Language/Version**: TypeScript 7.x (`web-app`) / 5.9.x (`api` tooling) with `strict: true`; Node.js
24 LTS

**Primary Dependencies**: Existing mandated stack only — React 19, `react-router` 8.5.4
(`useSearchParams`, `useLocation`, `Link`, `useNavigate`), Tailwind CSS, Vite+ (Vite, Oxlint, Oxfmt),
Vitest with Testing Library, Playwright. No new runtime or development dependencies are required.
API uses existing Express 5 + Prisma + PostgreSQL; no backend code change is planned.

**Storage**: No persisted storage change. Browser URL query string (and browser history) becomes the
source of truth for the list page's `limit`/`offset` configuration; React Router's URL state replaces
the current in-memory `web-app/src/state/listPageState.ts` module. PostgreSQL/Prisma and the existing
`Todo` model are untouched.

**Testing**: Vitest unit tests for URL query parsing/normalization/serialization helpers and page
math; Testing Library component tests for `TodoListPage` and list/detail return links using
`MemoryRouter` with initial URL entries and a location observer; Playwright E2E tests in the
existing `mobile` (390×844) and `desktop` (1440×900) projects for direct URL load, reload, copied URL
in a fresh context/tab, previous/next URL updates, browser back/forward, invalid/out-of-range
normalization, custom `limit`, unrelated query preservation, row-action return, add/delete URL
behavior, and error state behavior. A contract-alignment test asserts URL parameter names match
`contracts/openapi.yaml` `components.parameters.Limit`/`Offset`.

**Target Platform**: Browser React SPA served via Vite+; mobile-first UI limited to mobile and
desktop viewports. Node.js Express API unchanged.

**Project Type**: Monorepo web application with exactly two workspaces: `api` (Express API) and
`web-app` (React SPA).

**Performance Goals**: Previous/next page changes complete within 2 seconds end to end (spec SC-003;
inherits the existing 2-second target from `specs/002-todo-list-pagination/spec.md` SC-006); URL
normalization and serialization are synchronous pure operations; direct URL loads and page changes
use at most one list request, plus at most one clamp refetch when an out-of-range URL offset is
requested.

**Constraints**: URL parameter names MUST be exactly `limit` and `offset` matching the canonical
OpenAPI contract; `limit` default 10, maximum 100, `offset` default 0; both non-negative integers.
Invalid field values (negative, non-integer, empty, repeated, unsafe integer, or `limit` above 100)
normalize per field to that field's contract default while preserving a valid value for the other
field. `limit=0` remains a valid contract value and normalizes the effective offset to 0
(`limit=0&offset=0`) with previous/next navigation disabled. Out-of-range offsets (`offset >= total`)
clamp to the last valid non-empty page (or 0 when empty) and the URL updates to the effective
configuration. URL correction uses canonical base-10 decimal values with leading zeros removed and
emits exactly one `limit` and one `offset` (both present even at defaults), preserving unrelated
query parameters first followed by `limit` then `offset`. Invalid URL correction uses history replace
so it does not add navigation entries; prev/next navigation pushes history entries; unrelated query
parameters are ignored for pagination and preserved when pagination values are updated; API contract
and backend behavior remain unchanged.

**Scale/Scope**: Single shared TODO list; one SPA page (`/`), a small URL-parameter helper module,
row-action links/return navigation in the list/view/edit/delete pages, and updated unit/component/
E2E tests. No new routes, API endpoints, schema entities, database migrations, or dependencies.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. API-First Contract-Driven Development**: PASS — the canonical OpenAPI 3.2.1 contract
  (`contracts/openapi.yaml`) already defines `GET /api/v1/todos` with reusable `Limit`/`Offset`
  query parameters. No API behavioral change is introduced. The user-visible URL query contract is
  documented in `specs/003-shareable-pagination-url/contracts/url-query-contract.md` and explicitly
  binds its names/defaults/bounds to the OpenAPI parameters, with a Vitest contract-alignment check.
- **II. TypeScript Strict Mode Everywhere**: PASS — new URL parsing/serialization helpers and page
  updates are strictly typed, reuse generated `PaginatedTodos` types, and introduce no `any` or
  type-suppression comments.
- **III. Mandated Technology Stack**: PASS — changes stay inside `web-app` using React,
  `react-router`, Tailwind CSS, Vite+ (Vite, Oxlint, Oxfmt), Vitest, and Playwright. No new framework,
  ORM, linter/formatter, or workspace is introduced; mobile-first styling limited to mobile and
  desktop viewports is preserved.
- **IV. Automated Test Coverage (NON-NEGOTIABLE)**: PASS — every FR-001–FR-018 and acceptance scenario
  maps to Vitest unit/component tests and Playwright E2E tests at mobile and desktop viewports,
  including shareable URL, reload, back/forward, invalid/out-of-range normalization, custom `limit`,
  row-action preservation, and add/delete consistency.
- **V. Conventional Commits and Quality Gates**: PASS — all commits follow Conventional Commits and
  pass commitlint; `pnpm contract:lint`, `pnpm contract:types`, `pnpm lint`, `pnpm fmt:check`,
  `pnpm typecheck`, `pnpm test`, and `pnpm test:e2e` remain required gates.
- **VI. Paginated List Responses**: PASS — the client continues to consume the `items`/`total`/
  `limit`/`offset` pagination envelope; URL configuration maps directly to the standard `limit`/
  `offset` query parameters with default 10 and maximum 100; client and tests continue treating list
  responses as paged data and never assume an unbounded list.

**Post-Phase 1 re-check**: PASS — `research.md`, `data-model.md`,
`contracts/url-query-contract.md`, and `quickstart.md` preserve the mandated stack, two-workspace
structure, OpenAPI-aligned parameter naming, bounded pagination, and viewport scope. No violations,
deviations, or complexity exceptions are required.

## Project Structure

### Documentation (this feature)

```text
specs/003-shareable-pagination-url/
├── plan.md                              # This file (/speckit.plan command output)
├── research.md                          # Phase 0 output
├── data-model.md                        # Phase 1 output
├── quickstart.md                        # Phase 1 output
├── contracts/
│   └── url-query-contract.md            # Phase 1 output: shareable list URL query contract
├── spec.md                              # Feature specification
├── checklists/
│   └── requirements.md                  # Spec quality checklist
└── tasks.md                             # Created later by /speckit.tasks (NOT created here)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                         # Canonical OpenAPI 3.2.1 contract (unchanged; source of
                                         # truth for `limit`/`offset` names, defaults, bounds)

api/
├── prisma/
│   ├── schema.prisma                    # Unchanged
│   └── migrations/                      # No new migrations
├── src/                                 # Unchanged Express routes/services/validation
└── tests/                               # Existing pagination tests unchanged; API untouched
                                         # (URL contract-alignment test lives in web-app/tests)

web-app/
├── src/
│   ├── api/
│   │   └── todos.ts                     # Existing listTodos({ limit, offset }) reused unchanged
│   ├── lib/
│   │   ├── format.ts                    # Existing date formatting
│   │   ├── pagination.ts                # Existing page math (`pageCount`, `currentPageNumber`,
│   │   │                               # `clampOffset`, `PAGE_SIZE = 10`)
│   │   └── listUrlParams.ts             # NEW: parse/normalize/serialize list URL `limit`/`offset`
│   ├── components/
│   │   ├── Layout.tsx                   # Existing layout
│   │   └── PaginationControls.tsx       # Existing accessible Previous/Next + page/total status
│   ├── pages/
│   │   ├── TodoListPage.tsx             # URL-driven pagination source of truth, canonicalization,
│   │   │                               # prev/next history updates, add reset, clamp, row links
│   │   ├── TodoViewPage.tsx             # Return link preserves list query string
│   │   ├── TodoEditPage.tsx             # Save/cancel/back return paths preserve list query string
│   │   ├── TodoDeletePage.tsx           # Confirm/cancel/back return paths preserve list query string
│   │   └── NotFoundPage.tsx             # Existing not-found view
│   ├── state/
│   │   └── listPageState.ts             # REMOVED: in-memory offset no longer source of truth
│   └── generated/
│       └── openapi.d.ts                 # Existing generated types (unchanged)
├── tests/
│   ├── setup.ts                         # Remove in-memory list offset reset
│   ├── pagination.test.ts               # Existing page math tests (unchanged/extended if needed)
│   ├── listUrlParams.test.ts            # NEW: URL parsing/normalization/serialization tests
│   ├── urlContractAlignment.test.ts     # NEW: URL `limit`/`offset` names match OpenAPI contract
│   ├── PaginationControls.test.tsx      # Existing controls tests (unchanged)
│   ├── TodoListPage.test.tsx            # Updated: URL-driven fetch, URL updates, canonicalization,
│   │                                   # custom limit, add reset, row links with search
│   ├── TodoListPageConsistency.test.tsx # Updated: URL-driven out-of-range clamp, delete return
│   ├── TodoViewPage.test.tsx            # Updated/extended: back link preserves search
│   ├── TodoEditPage.test.tsx            # Updated/extended: save/cancel/back preserve search
│   ├── TodoDeletePage.test.tsx          # Updated/extended: confirm/cancel/back preserve search
│   └── todosApi.test.ts                 # Existing API client tests (unchanged)
└── e2e/
    ├── todos-pagination.spec.ts         # Updated for canonical URL assertions
    ├── todos-pagination-url.spec.ts     # NEW: shareable URL, reload, back/forward, normalization,
    │                                   # custom limit, row actions, add/delete, mobile + desktop
    ├── todos-pagination-consistency.spec.ts  # Updated for URL assertions
    └── ...existing add/view/edit/delete specs audited for URL preservation
```

**Structure Decision**: The existing two-workspace monorepo structure is retained unchanged. This
feature is frontend-only within `web-app`: a pure URL query helper in `web-app/src/lib/`, URL-driven
pagination in `web-app/src/pages/TodoListPage.tsx`, query-preserving return navigation in the three
row-action pages, removal of the obsolete in-memory offset module, and expanded Vitest/Playwright
coverage. Root `contracts/openapi.yaml` and the `api` workspace are unchanged.

## Phase 0: Outline & Research

Research is consolidated in [research.md](./research.md). Decisions cover:

1. Exact URL parameter names and source-of-truth alignment with the OpenAPI contract
   (`limit`/`offset`, defaults 10/0, max 100).
2. URL parsing, invalid-value normalization, and canonical serialization (deterministic, preserves
   unrelated query parameters, repeated/empty/non-integer/negative values fall back to defaults).
3. URL as the single source of truth for list pagination, including history semantics (push on
   prev/next; replace on normalization/clamp/mutation updates) and out-of-range offset clamping.
4. Preserving pagination configuration across view/edit/delete navigation by carrying the list query
   string on row-action links and return paths.
5. Handling `limit=0`, empty list, load errors/retry, and stale request cancellation under URL-driven
   effects.
6. Testing strategy, existing test migration, and removing the in-memory offset state module.

No `NEEDS CLARIFICATION` items remain.

## Phase 1: Design & Contracts

Design artifacts:

- [data-model.md](./data-model.md): URL-derived `Pagination Configuration` and canonical
  `Shareable List URL` entities, validation/normalization rules, and page-state transitions
  including `limit=0`, out-of-range clamping, add reset, and row-action return.
- [contracts/url-query-contract.md](./contracts/url-query-contract.md): the user-visible URL query
  contract for the TODO list page, explicitly bound to the canonical OpenAPI `Limit`/`Offset`
  parameters; documents canonical URL form, invalid-value normalization, history behavior, unrelated
  query parameters, and row-action query preservation. No backend contract change is required.
- [quickstart.md](./quickstart.md): runnable end-to-end validation scenarios and quality gates.

## Complexity Tracking

> No constitution violations or complexity exceptions. All gates pass with the mandated stack,
> the two-workspace structure, the existing OpenAPI 3.2.1 contract, and existing test/quality-gate
> tooling.
