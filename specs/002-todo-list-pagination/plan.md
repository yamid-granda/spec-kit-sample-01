# Implementation Plan: TODO List Pagination

**Branch**: `002-todo-list-pagination` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-todo-list-pagination/spec.md`

**Note**: This plan follows the Spec Kit `/speckit.plan` workflow and the project constitution
(v2.1.0), including Principle VI (Paginated List Responses). The updated OpenAPI 3.2.1 contract is
authored as part of this plan (`specs/002-todo-list-pagination/contracts/openapi.yaml`) and MUST be
promoted to the canonical `contracts/openapi.yaml` before any server handler, client code, or
feature test is implemented.

## Summary

Add standard offset pagination to the existing single shared TODO list. `GET /api/v1/todos` accepts
optional non-negative integer query parameters `limit` (default 10, maximum 100) and `offset`
(default 0), returns TODOs in newest-created-first order as a pagination envelope
`{ items, total, limit, offset }`, rejects invalid pagination values with `400 VALIDATION_ERROR`,
and returns an empty `items` array with accurate metadata for out-of-range offsets. The React SPA
list page requests one page at a time, displays the current page and total count with previous/next
controls, preserves the existing per-row view/edit/delete actions, handles add/delete edge cases so
users never remain on an empty page while TODOs exist, and keeps an explicit distinction between
empty-list, loading, and load-error states. All existing TODO behavior (CRUD, validation,
ordering, dedicated action pages, persistence) remains unchanged. No Prisma schema migration is
required. Automated coverage is extended across Vitest unit, integration, contract, component, and
Playwright E2E tests at mobile and desktop viewports.

## Technical Context

**Language/Version**: TypeScript 7.x with `strict: true`; Node.js 24 LTS

**Primary Dependencies**: Existing mandated stack only — Vite+ (`vp`, Vite, Oxlint, Oxfmt); React 19;
`react-router`; Tailwind CSS; Express 5; Prisma ORM; Zod; contract tooling (`@redocly/cli` lint and
`openapi-typescript` type generation); Vitest; Supertest; Ajv; Playwright; commitlint. No new
runtime or development dependencies are required.

**Storage**: PostgreSQL 17 accessed exclusively through Prisma ORM; existing `Todo` model and
`@@index([createdAt])` are reused. No schema or migration change is required.

**Testing**: Vitest for API unit (pagination query parsing), integration (real PostgreSQL test
database), contract (Ajv schema validation against `contracts/openapi.yaml`), and web-app component
/ helper tests; Playwright for E2E paging journeys at mobile (390×844) and desktop (1440×900)
viewports.

**Target Platform**: Node.js Express API server plus browser React SPA; supported viewports are
mobile and desktop only.

**Project Type**: Monorepo web application with exactly two workspaces: `api` (Express API) and
`web-app` (React SPA).

**Performance Goals**: Each page change completes within 2 seconds end to end (SC-006); API list
requests use bounded `take`/`skip` queries with a p95 under 200 ms for normal single-list usage.

**Constraints**: `limit` default 10, maximum 100; `limit` and `offset` non-negative integers; invalid
values rejected with `400 VALIDATION_ERROR` and no TODO data; out-of-range `offset` returns `200`
with empty `items` and accurate metadata; ordering is newest-created first with deterministic
`id` tie-break; OpenAPI 3.2.1 contract updated before implementation per Principles I and VI;
mobile-first UI limited to mobile and desktop viewports; no authentication or per-user paging.

**Scale/Scope**: Single shared TODO list; one updated API operation (`GET /api/v1/todos`); one
updated SPA list view plus pagination-aware navigation state; no new routes, schema entities, or
persisted user preferences.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. API-First Contract-Driven Development**: PASS — the updated OpenAPI 3.2.1 contract
  (`specs/002-todo-list-pagination/contracts/openapi.yaml`) is the first design artifact and is
  promoted to root `contracts/openapi.yaml` before implementation. API, SPA, and tests conform to
  it; `contract:lint`, `contract:types`, and contract tests remain quality gates.
- **II. TypeScript Strict Mode Everywhere**: PASS — both workspaces compile with `"strict": true`;
  pagination query parsing and response types derive from the generated OpenAPI types without
  `any` or `@ts-ignore`.
- **III. Mandated Technology Stack**: PASS — monorepo with exactly two workspaces `api` and
  `web-app`; Vite+ (Vite, Oxlint, Oxfmt), React, Tailwind CSS, Node.js/Express, PostgreSQL/Prisma;
  no new framework, ORM, linter, formatter, or workspace; mobile-first viewport support limited to
  mobile and desktop.
- **IV. Automated Test Coverage (NON-NEGOTIABLE)**: PASS — every FR-001–FR-020 and AS in the spec
  maps to Vitest unit/integration/contract/component tests and Playwright E2E tests at mobile and
  desktop viewports; existing API contract tests and SPA list tests are updated for the envelope
  and bounded pages.
- **V. Conventional Commits and Quality Gates**: PASS — commitlint + Conventional Commits, Oxlint,
  Oxfmt, strict typecheck, Vitest, Playwright, and OpenAPI contract validation gate all changes.
- **VI. Paginated List Responses**: PASS — `GET /todos` accepts `limit`/`offset` query parameters;
  declares default `limit` 10 and maximum `limit` 100; returns the reusable pagination envelope
  (`items`, `total`, `limit`, `offset`) via shared `PaginationMetadata`; rejects `limit > 100` and
  invalid values with `400`; returns empty `items` with accurate metadata for out-of-range
  `offset`; client and tests treat list responses as paged data.

**Post-Phase 1 re-check**: PASS — `research.md`, `data-model.md`,
`contracts/openapi.yaml`, and `quickstart.md` remain within the mandated stack, two-workspace
structure, contract-first workflow, and Principle VI pagination convention. No violations,
deviations, or complexity exceptions are required.

## Project Structure

### Documentation (this feature)

```text
specs/002-todo-list-pagination/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── openapi.yaml     # Phase 1 output; proposed canonical contract to promote to repo root
├── spec.md              # Feature specification
├── checklists/          # Optional spec quality checklist
└── tasks.md             # Created later by /speckit.tasks (NOT created here)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                 # Canonical shared OpenAPI 3.2.1 contract (updated first from
                                 # specs/002-todo-list-pagination/contracts/openapi.yaml)

api/
├── prisma/
│   ├── schema.prisma            # Unchanged Todo model and createdAt index
│   └── migrations/              # No new migration
├── src/
│   ├── app.ts                   # Unchanged app wiring
│   ├── lib/
│   │   ├── errors.ts            # Existing ApiError
│   │   ├── todoValidation.ts    # Existing description/id validation
│   │   └── paginationValidation.ts  # Parse/validate limit & offset query parameters
│   ├── routes/
│   │   └── todos.ts             # GET / validates pagination and returns envelope
│   ├── services/
│   │   └── todoService.ts       # listTodos({ limit, offset }) uses skip/take + count
│   ├── middleware/
│   │   └── errorHandler.ts      # Existing JSON error envelope
│   └── generated/
│       └── openapi.d.ts         # Regenerated from contract (not hand-edited)
└── tests/
    ├── unit/
    │   └── paginationValidation.test.ts
    ├── integration/
    │   ├── todos-create-list-get.test.ts     # Updated for envelope
    │   └── todos-list-pagination.test.ts     # Default/custom/max/invalid/out-of-range
    └── contract/
        ├── todos-list-create-get.test.ts     # Updated for PaginatedTodos schema
        └── todos-list-pagination.test.ts

web-app/
├── src/
│   ├── api/
│   │   └── todos.ts             # listTodos({ limit, offset }) returns PaginatedTodos
│   ├── lib/
│   │   ├── format.ts            # Existing date formatting
│   │   └── pagination.ts        # Page math: offset, page count, clamp to last non-empty page
│   ├── components/
│   │   ├── Layout.tsx           # Existing layout
│   │   └── PaginationControls.tsx  # Accessible Previous/Next + page/total status
│   ├── pages/
│   │   ├── TodoListPage.tsx     # Paged fetch, controls, add resets to first page, error/empty
│   │   ├── TodoDeletePage.tsx   # Existing delete flow (returns to list)
│   │   ├── TodoEditPage.tsx     # Existing edit flow
│   │   ├── TodoViewPage.tsx     # Existing view flow
│   │   └── NotFoundPage.tsx     # Existing not-found view
│   ├── state/
│   │   └── listPageState.ts     # In-memory current list offset preserved across SPA navigation
│   └── generated/
│       └── openapi.d.ts         # Regenerated from contract (not hand-edited)
├── tests/
│   ├── pagination.test.ts
│   ├── PaginationControls.test.tsx
│   ├── TodoListPage.test.tsx    # Updated for paged responses and edge cases
│   └── ...existing page tests updated for PaginatedTodos fixture
└── e2e/
    ├── todos-pagination.spec.ts # Paging, add/delete page clamping, mobile + desktop
    └── ...existing specs updated to not assume a single unbounded list response
```

**Structure Decision**: The existing two-workspace monorepo structure is retained unchanged. The
canonical shared OpenAPI 3.2.1 contract lives at root `contracts/openapi.yaml` and is updated first
from this plan's `contracts/openapi.yaml`. `api` owns pagination query validation, the Prisma
`skip`/`take` + `count` service query, route wiring, and API tests. `web-app` owns the paginated
API client, page math helpers, pagination controls, list page state, component tests, and Playwright
E2E tests. No new workspace, route, Prisma model, or database migration is introduced.

## Complexity Tracking

> No constitution violations or complexity exceptions. All gates pass with the mandated stack,
> the two-workspace structure, and the existing OpenAPI 3.2.1 contract workflow.
