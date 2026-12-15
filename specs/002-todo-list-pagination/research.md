# Phase 0 Research: TODO List Pagination

**Feature**: `specs/002-todo-list-pagination` | **Date**: 2026-12-15

All technical unknowns from the plan's Technical Context are resolved below. No `NEEDS
CLARIFICATION` items remain.

## 1. Pagination contract shape (OpenAPI 3.2.1)

- **Decision**: Update `GET /todos` in the OpenAPI 3.2.1 contract to accept optional query
  parameters `limit` (integer, minimum `0`, maximum `100`, default `10`) and `offset` (integer,
  minimum `0`, default `0`), exposed as reusable `components.parameters.Limit` and
  `components.parameters.Offset`. The `200` response uses a reusable `PaginationMetadata` schema
  (`total`, `limit`, `offset`, all required non-negative integers, `limit` ≤ 100) and a
  `PaginatedTodos` envelope schema composed with `allOf` of `PaginationMetadata` plus required
  `items` (array of `Todo`, `maxItems: 100`, ordered newest-created first). `400` uses the existing
  `ErrorResponse`/`BadRequest` response with `VALIDATION_ERROR`. Contract version bumps to `1.1.0`.
- **Rationale**: Directly follows Constitution Principle VI (standard `limit`/`offset` convention,
  declared default and maximum, reusable metadata schema, envelope with ordered `items`). A
  separate reusable `PaginationMetadata` schema lets future list endpoints reuse the same envelope
  fields as required by Principle VI.
- **Alternatives considered**: Page-number/page-size parameters (rejected: violates Principle VI
  offset convention and the spec assumption); response headers only (`X-Total-Count`) (rejected:
  Principle VI requires metadata in the response envelope); putting `items` inside a generic
  schema with inline metadata (rejected: Principle VI requires reusable shared metadata schema).

## 2. Validation of `limit` and `offset`

- **Decision**: Add `api/src/lib/paginationValidation.ts` using Zod (already a dependency) to parse
  the Express query values. Accept only values that are non-negative base-10 integer strings
  (`/^\d+$/`) within safe integer range; parse to numbers. `limit` must be `0..100`; `offset` must
  be `>= 0`. Missing/undefined values apply defaults `limit = 10`, `offset = 0`. Any other value —
  negative (`-1`), fractional (`1.5`), non-numeric (`abc`), empty string, repeated/array parameter,
  or `limit > 100` — returns `400 VALIDATION_ERROR` with `fieldErrors` keyed by `limit` and/or
  `offset` and no TODO data. Server-side validation is the enforced boundary even though the
  contract declares the schema constraints.
- **Rationale**: Satisfies FR-005, FR-006, FR-008, and SC-004 with clear, field-specific errors
  consistent with the existing `ErrorResponse` shape and Zod validation pattern. Rejecting array
  query values prevents ambiguous repeated-parameter behavior.
- **Alternatives considered**: Coercing floats/strings silently (rejected: spec requires rejecting
  non-integers and invalid values); clamping `limit > 100` to 100 (rejected: spec requires a
  validation error above the maximum); Express `req.query` type coercion without explicit parsing
  (rejected: Express may produce arrays/objects; explicit parsing is deterministic).
- **Edge note**: `limit = 0` is a non-negative integer within `0..100`; it is valid and returns
  `items: []`, accurate `total`, `limit: 0`, and `offset`. The UI always requests the configured
  non-zero page size (10), so this only affects direct API consumers.

## 3. Database query and ordering

- **Decision**: Change `listTodos` in `api/src/services/todoService.ts` to accept `{ limit, offset }`
  and execute a Prisma interactive/batch transaction running `prisma.todo.findMany({ orderBy:
  [{ createdAt: 'desc' }, { id: 'desc' }], skip: offset, take: limit })` and
  `prisma.todo.count()` so `items` and `total` come from a consistent snapshot, then return
  `{ items, total, limit, offset }`. Reuse the existing `Todo` model and `@@index([createdAt])`; no
  Prisma schema change or migration is required.
- **Rationale**: Uses the mandated Prisma ORM and PostgreSQL; `skip`/`take` bounds the result set
  (SC-001); the existing `createdAt` descending plus unique `id` tie-break keeps ordering stable so
  TODOs appear on exactly one page with no duplicates or omissions (FR-002, FR-017, SC-002).
  Transactional `findMany` + `count` keeps metadata accurate under concurrent changes (edge case).
- **Alternatives considered**: Fetching all rows and slicing in memory (rejected: unbounded query
  violates Principle VI and the spec's bounded-response intent); cursor pagination (rejected:
  Principle VI and spec mandate offset convention); adding a new DB column/index migration
  (rejected: unnecessary; existing `createdAt` index supports the ordering; deterministic `id`
  tie-break works with the existing schema).

## 4. API client and response typing

- **Decision**: Regenerate `api/src/generated/openapi.d.ts` and
  `web-app/src/generated/openapi.d.ts` from the promoted contract via `pnpm contract:types`.
  Update `web-app/src/api/todos.ts` so `listTodos(params?: { limit?: number; offset?: number })`
  returns `PaginatedTodos` from generated `components['schemas']`, building the query string only
  for provided parameters. Add a typed `PaginationMetadata` alias if useful. Existing `createTodo`,
  `getTodo`, `updateTodo`, and `deleteTodo` signatures remain unchanged.
- **Rationale**: Keeps strict TypeScript aligned with the contract (Principle I and II) and forces
  the client to consume the envelope instead of assuming an unbounded array (Principle VI).
- **Alternatives considered**: Hand-written pagination types (rejected: drifts from contract);
  changing other endpoints (rejected: only the list endpoint is a collection and only it needs
  pagination; single-resource endpoints remain unchanged).

## 5. Frontend page state, page math, and controls

- **Decision**:
  - The list page always requests `limit = 10` (PAGE_SIZE constant in `web-app/src/lib/pagination.ts`)
    with `offset = pageIndex * PAGE_SIZE`; page count is `total === 0 ? 1 : Math.ceil(total / limit)`,
    and displayed page number is `Math.floor(offset / limit) + 1` of `pageCount`.
  - Add a pure helper `clampOffset(offset, limit, total)` returning `0` when `total === 0` and
    otherwise `Math.min(offset, Math.floor((total - 1) / limit) * limit)` so any stale/out-of-range
    page resolves to the last non-empty page (FR-015, FR-016). The list page compares requested offset
    with the response metadata and, when `offset >= total && total > 0`, refetches the clamped offset.
  - Hold the current list offset in a small in-memory app state module
    (`web-app/src/state/listPageState.ts`) rather than URL query parameters, so returning from the
    dedicated delete/edit/view pages within the SPA restores the page the user was on; a page
    refresh or opening the list starts at offset `0` (per spec assumption: current page in
    application state, not encoded in the URL). On a successful add, reset the stored offset to `0`
    and reload the first page so the new newest TODO is visible and the total increments (FR-017,
    AS 3.3). After a delete that empties the last page, returning to `/` restores the saved offset
    and the clamp logic moves the user to the last non-empty page (AS 3.1); deleting the only TODO
    results in `total = 0`, page 1 empty state, and disabled controls (AS 3.2).
  - `PaginationControls` renders an accessible `<nav aria-label="Pagination">` with Previous and
    Next buttons (`disabled` when `offset === 0` / `offset + items.length >= total` or `total === 0`),
    and a status line `Page X of Y` and `Total: N TODO(s)` in an `aria-live="polite"` region.
    Disabled buttons rather than hidden controls are used for clear accessibility and testability
    (FR-011, FR-012). Tailwind mobile-first styles stack/wrap cleanly at mobile and expand on `lg:`
    desktop breakpoints, keeping controls reachable at 390×844 and 1440×900 (FR-018, SC-007).
  - Loading clears stale/previous error state; a failed list request clears displayed items (or never
    renders the previous page's rows as current), shows a clear `role="alert"` error, and is visually
    and semantically distinct from the empty state. The empty state renders only on a successful
    response with `total === 0` / `items.length === 0` (FR-014, FR-019).
  - Preserve the existing table columns and per-row View/Edit/Delete links (`aria-label`s and routes)
    for every item in `items` (FR-013, SC-009).
- **Rationale**: Simple previous/next navigation with current page and total matches the spec
  assumption (no numbered jumps or user-selectable page size required); pure helpers make edge cases
  unit-testable; in-memory state matches the "application state, not URL" assumption while still
  satisfying delete-page return behavior.
- **Alternatives considered**: Encoding page in URL query (allowed but explicitly not required by
  assumption; rejected to keep scope lean); storing page only in `TodoListPage` local state
  (rejected: unmounting on navigation to `/todos/:id/delete` loses the page, making FR-015 hard to
  demonstrate after returning from the dedicated delete page); sessionStorage/localStorage
  (rejected: would survive refresh, conflicting with the assumption that refresh opens page 1).

## 6. Error handling and API failure display

- **Decision**: `ApiRequestError` remains the single client error shape. A network failure or
  non-2xx list response sets a list error message and hides/clears the table and pagination
  controls, showing a clear alert; retry occurs on next navigation/refresh or subsequent successful
  action. Validation errors from the API (400) continue to surface `fieldErrors` where applicable.
- **Rationale**: FR-019 requires clear errors and no stale/falsely successful data; FR-014 requires
  distinguishing empty from failed. Reusing the existing error envelope avoids contract churn.
- **Alternatives considered**: Keeping last successful rows visible with an error banner (rejected:
  risks presenting stale data as current); auto-retry loops (rejected: unnecessary complexity and
  could mask persistent storage outages).

## 7. Testing strategy and existing test migration

- **Decision**:
  - API unit tests (`api/tests/unit/paginationValidation.test.ts`): defaults, valid custom/max
    boundary, `limit = 0`, negative, fractional, non-numeric, empty, repeated/array values,
    `limit > 100`, and large `offset`.
  - API integration tests (`api/tests/integration/todos-list-pagination.test.ts` + updated existing
    list integration test): seeded 25 TODOs verify default 10 newest-first, custom slices with
    accurate `total`/`limit`/`offset`, max 100 succeeds, invalid values return 400 `VALIDATION_ERROR`
    with `fieldErrors` and no items, out-of-range offset returns 200 empty items with accurate
    metadata, empty list returns total 0, full traversal of all pages yields every TODO exactly once
    in newest-first order (SC-002), and concurrent insert between page requests still returns valid
    metadata. Existing create/get tests that assert the old array response update to
    `PaginatedTodos` and `response.body.items`.
  - API contract tests: validate list responses against `PaginatedTodos` (and nested `Todo` via
    Ajv dereferencing), validation errors against `ErrorResponse`, and contract-level assertions on
    declared parameters/default/max in `contracts/openapi.yaml`.
  - Web-app unit/component tests: pure page math (`offset`, `pageCount`, `clampOffset`), paginated
    API client query-string construction, `PaginationControls` disabled/enabled states and labels,
    `TodoListPage` paging/prev/next, total/page display, add resets to first page, delete-return
    clamping, empty state vs load-error state, stale-data clearing on error, and per-row actions on
    any page. Existing page tests update their mocked list response to the envelope.
  - Playwright E2E (`web-app/e2e/todos-pagination.spec.ts` and updates to existing specs): seed
    >10 TODOs via API, verify first-page bounded newest-first rows and page/total display, navigate
    next/previous with no duplicates/omissions, disabled controls at boundaries, add from a later
    page lands on first page with new TODO and incremented total, delete last TODO on last page
    lands on previous non-empty page, delete all shows empty first page, storage/network failure
    shows clear error without stale rows (request interception), view/edit/delete still work on any
    page, all implemented and passing in both `mobile` and `desktop` Playwright projects. Existing
    E2E specs are audited so they do not assume the list contains all seeded TODOs on one page.
  - Gates: `pnpm contract:lint`, `pnpm contract:types`, `pnpm lint`, `pnpm fmt:check`,
    `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and commitlint.
- **Rationale**: Maps every FR and AS to automated tests (Principle IV) and keeps the existing
  quality gates (Principle V) sufficient without new tooling.
- **Alternatives considered**: Mock-only API pagination tests (rejected: persistence, ordering, and
  SQL `skip`/`take` correctness require real PostgreSQL integration); single-viewport E2E (rejected:
  constitution requires mobile and desktop viewport coverage); skipping migration of old tests
  (rejected: old array assertions would fail and contradict the new contract).

## 8. Contract promotion workflow

- **Decision**: During implementation, first copy/merge
  `specs/002-todo-list-pagination/contracts/openapi.yaml` into root `contracts/openapi.yaml`, run
  `pnpm contract:lint`, and regenerate types (`pnpm contract:types`) before editing server or client
  code. Commit the contract update separately or as the first logical step of the feature change per
  Conventional Commits governance.
- **Rationale**: Principle I requires the contract to be reviewed/approved before server handler,
  client code, or feature test implementation; the plan phase produces the proposed contract while
  keeping the plan command non-implementing.
- **Alternatives considered**: Editing runtime code first and updating the contract afterward
  (rejected: violates Principle I and governance workflow step 2).
