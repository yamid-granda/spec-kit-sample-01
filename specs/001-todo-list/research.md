# Phase 0 Research: TODO List Application

**Feature**: `specs/001-todo-list` | **Date**: 2026-12-15

All technical unknowns from the plan's Technical Context are resolved below.

## 1. Monorepo and workspace tooling

- **Decision**: Use pnpm workspaces with exactly two workspaces, `api` and `web-app`
  (`pnpm-workspace.yaml` lists only those two). Root `package.json` exposes aggregate scripts
  (`lint`, `fmt:check`, `typecheck`, `test`, `test:e2e`, `contract:lint`, `contract:types`).
  Each workspace uses Vite+ (`vp`) for build, lint (Oxlint), format (Oxfmt), and Vitest execution.
- **Rationale**: pnpm workspaces are native to Node.js monorepos, fast, and enforce strict
  dependency boundaries; keeping only two workspaces satisfies Principle III.
- **Alternatives considered**: npm workspaces (simpler but weaker workspace ergonomics);
  adding a third `shared` package (rejected because the constitution mandates exactly two
  workspaces; shared artifacts therefore live in root `contracts/`).

## 2. API contract workflow (OpenAPI 3.2.1)

- **Decision**: Author the API contract in OpenAPI 3.2.1 at repository root
  `contracts/openapi.yaml` (initial version authored from
  `specs/001-todo-list/contracts/openapi.yaml`) before any implementation. Validate the contract
  with `@redocly/cli` lint in CI and locally. Generate TypeScript types with `openapi-typescript`
  into each workspace's `src/generated/openapi.d.ts` (not hand-edited). API contract tests use
  Vitest + Supertest and validate status codes and JSON response bodies against the contract
  schemas with Ajv.
- **Rationale**: Satisfies Principle I and ensures backend, frontend, and tests share one
  machine-readable contract. Generated types keep strict TypeScript aligned with the contract.
- **Alternatives considered**: Code-first route definitions (rejected: violates API-first
  principle); a third shared types package (rejected: workspace count constraint; generated types
  per workspace avoid it).

## 3. API resource design and error semantics

- **Decision**: Expose JSON REST endpoints under `/api/v1`:
  - `GET /todos` → `200` list of TODOs, newest-created first
  - `POST /todos` with `{ "description": string }` → `201` created TODO
  - `GET /todos/{todoId}` → `200` TODO or `404`
  - `PATCH /todos/{todoId}` with `{ "description": string }` → `200` updated TODO or `404`
  - `DELETE /todos/{todoId}` → `204` or `404`
  Use a UUID `id` as the technical resource identifier for URLs and update/delete targeting; it is
  not a user-facing TODO attribute. TODO JSON contains `id`, `description`, `createdAt`,
  `updatedAt` (`createdAt`/`updatedAt` are UTC ISO-8601 date-time strings). Validation failure
  returns `400` with error code `VALIDATION_ERROR` and `fieldErrors`; missing resource returns
  `404` with `NOT_FOUND`; unexpected failures return `500` with `INTERNAL_ERROR`. Error body shape
  is `{ "error": { "code": string, "message": string, "fieldErrors"?: Record<string,string> } }`.
- **Rationale**: Standard REST semantics map cleanly to the SPA views and test scenarios; an
  explicit `id` is required for `/todos/:id` pages and update/delete operations while preserving
  the three user-facing fields rule (FR-013).
- **Alternatives considered**: Using the description as key (rejected: descriptions are editable
  and not unique); `PUT` instead of `PATCH` (rejected: update only modifies one field; `PATCH`
  reflects partial update semantics precisely).

## 4. Description validation

- **Decision**: Trim leading/trailing whitespace before storing; reject empty or whitespace-only
  descriptions with `400` and a clear message; preserve internal whitespace, Unicode, and special
  characters; enforce no maximum length (only a non-whitespace requirement). Both contract schema
  (`minLength: 1`, `pattern: "\\S"`) and server validation (Zod + explicit trim) enforce this.
- **Rationale**: Directly satisfies FR-002, FR-009, FR-013, and the edge cases in the spec without
  inventing an arbitrary length limit.
- **Alternatives considered**: Adding a maximum length (rejected: not specified in spec);
  rejecting without trimming (rejected: spec requires storing descriptions without surrounding
  whitespace).

## 5. Database and persistence

- **Decision**: PostgreSQL 17 via Prisma ORM. `Todo` model: `id` UUID primary key, `description`
  text, `createdAt` timestamptz default now, `updatedAt` timestamptz updated automatically on
  update. A single Prisma migration creates the table. `TodoService` uses a PrismaClient
  singleton. Tests use a dedicated PostgreSQL test database and run migrations before tests,
  cleaning tables between tests. Runtime `DATABASE_URL` supplied via environment variable.
- **Rationale**: Matches mandated stack; `createdAt` immutable, `updatedAt` auto-refreshed;
  persistence survives restarts; Prisma migration satisfies versioned schema requirement.
- **Alternatives considered**: SQLite/in-memory (rejected: real PostgreSQL integration required);
  raw SQL client (rejected: constitution mandates Prisma ORM).

## 6. Web-app routing and views

- **Decision**: React 19 SPA with `react-router` routes:
  - `/` — TODO list view with add form and table/list with an actions column per row containing
    exactly **view**, **edit**, **delete** links/buttons
  - `/todos/:id` — read-only view page (description, createdAt, updatedAt, link back to list)
  - `/todos/:id/edit` — edit page prefilled with description, save and cancel actions
  - `/todos/:id/delete` — delete page showing TODO details, explicit confirm and cancel actions
  - any unmatched or missing-TODO route — not-found page with link back to list
  Navigation uses client-side routing (no full browser reload). On successful save/update/delete
  or cancel, navigate back to `/`. Direct URL load/refresh works via SPA fallback; in development
  Vite serves SPA fallback and proxies `/api` to the API; production deployment uses Express to
  serve `web-app/dist` static assets with fallback to `index.html` for non-API routes.
- **Rationale**: Satisfies FR-017–FR-023 and SC-009/SC-010; distinct URLs per action page make
  direct navigation, refresh, and browser history testable.
- **Alternatives considered**: Modal-based edit/delete (rejected: user requires separate pages);
  hash routing (rejected: distinct URLs with history API are standard and work with server
  fallback).

## 7. Mobile-first viewport strategy

- **Decision**: Tailwind CSS mobile-first: base styles target mobile; desktop enhancements use
  responsive breakpoint utilities. Only two Playwright viewport projects are defined: mobile
  (e.g., 390×844) and desktop (e.g., 1440×900); no tablet viewport project or tablet-specific
  design is created. The actions column remains accessible on mobile (compact controls with
  accessible labels) and desktop.
- **Rationale**: Satisfies the constitution's mobile-first rule and spec FR-015/FR-016/SC-007
  without creating unsupported viewports.
- **Alternatives considered**: Separate mobile/tablet/desktop apps (rejected: excessive and
  violates viewport scope); desktop-first with mobile adjustments (rejected: constitution requires
  mobile-first).

## 8. Testing strategy and quality gates

- **Decision**:
  - Vitest unit tests for API validation/service logic and web-app components/helpers.
  - Vitest integration tests for Express routes against a real test PostgreSQL database with
    Prisma migrations applied.
  - Vitest contract tests asserting API responses match `contracts/openapi.yaml` schemas via Ajv.
  - Playwright E2E tests starting API + web-app, covering add/view/update/delete, validation,
    persistence after reload/restart, direct URL refresh, not-found handling, actions column, and
    SPA navigation without full reloads at both mobile and desktop viewports.
  - Quality gates: Oxlint, Oxfmt check, `tsc --noEmit` strict typecheck, contract lint, Vitest,
    Playwright, commitlint (Conventional Commits).
- **Rationale**: Every FR/AS has automated coverage and contract conformance is verified; all
  gates match Principles IV and V.
- **Alternatives considered**: Mock-only API tests (rejected: real database integration and
  persistence requirements); single viewport E2E (rejected: constitution requires mobile and
  desktop viewport coverage).
