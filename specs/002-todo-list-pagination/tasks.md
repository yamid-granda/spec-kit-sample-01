---
description: "Task list for TODO List Pagination implementation"
---

# Tasks: TODO List Pagination

**Input**: Design documents from `/specs/002-todo-list-pagination/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/openapi.yaml, quickstart.md

**Tests**: Included because the feature specification, plan, and constitution Principle IV (NON-NEGOTIABLE) require automated Vitest (unit/integration/contract/component) and Playwright E2E coverage for every FR and AS at mobile and desktop viewports.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions
- **Contract-first**: Promote `specs/002-todo-list-pagination/contracts/openapi.yaml` to canonical `contracts/openapi.yaml` and regenerate generated types before any server handler, client code, or feature test is implemented (Constitution Principles I and VI)

## Path Conventions

- **Monorepo root**: `contracts/`, `package.json`, `pnpm-workspace.yaml`, tooling configs
- **API workspace**: `api/src/`, `api/tests/`, `api/prisma/`
- **Web-app workspace**: `web-app/src/`, `web-app/tests/`, `web-app/e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Promote the reviewed pagination contract and align generated types before any code

- [x] T001 Promote the reviewed OpenAPI 3.2.1 contract from `specs/002-todo-list-pagination/contracts/openapi.yaml` to canonical `contracts/openapi.yaml`, run `pnpm contract:lint`, and regenerate types with `pnpm contract:types` into `api/src/generated/openapi.d.ts` and `web-app/src/generated/openapi.d.ts`; confirm the contract declares the `limit`/`offset` query parameters (defaults `10`/`0`, maximum `100`), reusable `PaginationMetadata` (`total`, `limit`, `offset`), `PaginatedTodos` (`items` max 100), and `400` validation response with `ErrorResponse` per `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset` and `[contracts/openapi.yaml](./contracts/openapi.yaml)`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Shared pagination plumbing (API query parsing/list service/route wiring + typed client + page math/state) that MUST exist before any user story can be exercised end to end

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T002 [P] Implement API pagination query parsing and validation in `api/src/lib/paginationValidation.ts` for the `limit` and `offset` request parameters, enforcing all parsing, default (`limit = 10`, `offset = 0`), integer/bounds (`0 <= limit <= 100`, non-negative `offset`), rejection of repeated/array/empty/fractional/non-numeric/negative values, and field-level error messages per `[data-model.md](./data-model.md)` request parameters `limit` and `offset` and its Validation rules; expose a typed parse result usable by the route handler
- [x] T003 [P] Update `api/src/services/todoService.ts` `listTodos({ limit, offset })` to query a bounded page with Prisma `findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: offset, take: limit })` and `prisma.todo.count()` inside a consistent snapshot transaction (e.g., interactive transaction with `RepeatableRead`), returning `{ items, total, limit, offset }` conforming to `[data-model.md](./data-model.md)` `Todo.id`, `Todo.description`, `Todo.createdAt`, `Todo.updatedAt`, `Page.items`, `Page.total`, `Page.limit`, and `Page.offset`
- [x] T004 [P] Update typed list client `listTodos(params?: { limit?: number; offset?: number })` in `web-app/src/api/todos.ts` to return `PaginatedTodos` from `web-app/src/generated/openapi.d.ts` and append provided `limit`/`offset` query parameters without sending omitted parameters, per `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset` (depends on T001)
- [x] T005 [P] Create page math helpers and in-memory list page state in `web-app/src/lib/pagination.ts` (`PAGE_SIZE = 10`, page count `total === 0 ? 1 : Math.ceil(total / limit)`, current page number `Math.floor(offset / limit) + 1`, `clampOffset(offset, limit, total)`) and `web-app/src/state/listPageState.ts` (get/set/reset current list offset across SPA navigation), following the client page-state behavior in `[data-model.md](./data-model.md)` and `[data-model.md](./data-model.md)` `Page.limit`, `Page.total`, `Page.offset`
- [x] T006 Update `GET /todos` in `api/src/routes/todos.ts` to parse query parameters with `api/src/lib/paginationValidation.ts`, call `listTodos` from `api/src/services/todoService.ts`, return `200` `PaginatedTodos`, and map invalid parameters to `400 VALIDATION_ERROR` `ErrorResponse` with `fieldErrors` and no TODO data per `contracts/openapi.yaml` and `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset` (depends on T002, T003)

**Checkpoint**: Foundation ready — paginated API and typed paged client are available to all stories

---

## Phase 3: User Story 1 - Browse TODOs Page by Page (Priority: P1) 🎯 MVP

**Goal**: Users with more TODOs than fit on one page see the newest TODOs first on a bounded first page, with current page, total count, and accessible previous/next controls at mobile and desktop viewports; each row keeps view/edit/delete actions.

**Independent Test**: Create more TODOs than one page holds via the API, open `/`, confirm only one page of newest-first TODOs is shown with page/total text, navigate next/previous with no duplicates or omissions, verify disabled controls at boundaries, verify loading/empty/error states differ and row actions work on any page, in both mobile and desktop Playwright projects.

### Tests for User Story 1 (write first, ensure they FAIL before implementation) ⚠️

- [x] T007 [P] [US1] Add web-app component tests in `web-app/tests/PaginationControls.test.tsx` and update `web-app/tests/TodoListPage.test.tsx` for paginated `PaginatedTodos` fixtures: request uses paged `limit`/`offset`, bounded rows rendered, page number + total shown, Previous/Next enabled/disabled states, loading indicator shown while pending and replaced after resolution, distinct loading/empty/error states, stale rows cleared on load error, and view/edit/delete actions present on displayed TODOs (assert against `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset` semantics)
- [x] T008 [P] [US1] Add Playwright E2E tests in `web-app/e2e/todos-pagination.spec.ts` (runs in both mobile 390×844 and desktop 1440×900 projects) seeding 25 TODOs: only first page shown newest-first, current page/total displayed, next/previous navigation shows the correct slices with no duplicates or omissions, boundaries disable controls, page changes complete within 2 seconds after awaiting updated page status (SC-006), and controls remain usable/accessible at both viewports

### Implementation for User Story 1

- [x] T009 [US1] Create accessible pagination controls component in `web-app/src/components/PaginationControls.tsx`: `<nav aria-label="Pagination">`, Previous/Next buttons disabled at boundaries (`offset === 0` / no next page / `total === 0`), `Page X of Y` and total count in an `aria-live="polite"` region, mobile-first Tailwind styles with desktop (`lg:`) enhancements only, typed with pagination metadata per `[data-model.md](./data-model.md)` `Page.total`, `Page.limit`, `Page.offset`
- [x] T010 [US1] Update `web-app/src/pages/TodoListPage.tsx` to request one page via `listTodos({ limit: PAGE_SIZE, offset })` using `web-app/src/lib/pagination.ts` and `web-app/src/state/listPageState.ts`, render `web-app/src/components/PaginationControls.tsx`, display current page and total TODOs, distinguish loading/empty/load-error states, clear stale rows and pagination controls on load failure, show a clear retryable error alert, and preserve the existing row fields and view/edit/delete actions for every item in `items` per `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset`

**Checkpoint**: User Story 1 is fully functional and independently testable (MVP)

---

## Phase 4: User Story 2 - Request a Specific Page and Bounded Page Size (Priority: P2)

**Goal**: API consumers can request TODOs with explicit `limit`/`offset` and receive a bounded page plus accurate metadata; default 10 and maximum 100 limits are enforced; invalid values are rejected with clear validation errors; out-of-range offsets and empty lists return empty pages with accurate metadata.

**Independent Test**: Request `GET /api/v1/todos` with omitted, custom (including maximum `100`), invalid (above maximum, negative, non-integer, empty, repeated, non-numeric), out-of-range offset (including `offset === total`), and empty-list conditions and verify status, returned TODO slice, metadata, and contract schema conformance for every case.

### Tests for User Story 2 (write first, ensure they FAIL before implementation) ⚠️

- [x] T011 [P] [US2] Add API unit tests in `api/tests/unit/paginationValidation.test.ts` for omitted defaults, custom valid values, `limit = 0`, `limit = 100` boundary, `limit > 100`, negative, fractional, non-numeric, empty, repeated/array query values, large `offset`, and unsafe integers against validation rules in `[data-model.md](./data-model.md)` request parameters `limit` and `offset` and effective `Page.limit`, `Page.offset`
- [x] T012 [P] [US2] Add API integration tests in `api/tests/integration/todos-list-pagination.test.ts` against the test PostgreSQL database for default 10 newest-first, custom slice, maximum 100, `limit = 0`, invalid values returning `400` with `VALIDATION_ERROR` and `fieldErrors` and no TODO data, out-of-range offset (`offset === total` and `offset > total`) returning `200` empty `items` with accurate metadata, empty list total zero, paging through all pages yielding every TODO exactly once in newest-first order, and metadata accuracy under concurrent writes, per `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset`, `Todo.id`, `Todo.createdAt`; update `api/tests/integration/todos-create-list-get.test.ts` to read `response.body.items` from the `PaginatedTodos` envelope
- [x] T013 [P] [US2] Add API contract tests in `api/tests/contract/todos-list-pagination.test.ts` validating `200` list responses against `PaginatedTodos`/`PaginationMetadata` and `400` errors against `ErrorResponse` via Ajv against `contracts/openapi.yaml`, asserting the contract declares `limit` default `10`/max `100` and `offset` default `0`; update existing list assertions in `api/tests/contract/todos-list-create-get.test.ts` to the `PaginatedTodos` envelope

### Implementation for User Story 2

- [x] T014 [US2] Complete strict validation and error handling in `api/src/lib/paginationValidation.ts` and `api/src/routes/todos.ts` so all invalid pagination inputs (above max, negative, non-integer, non-numeric, empty, repeated/array) return `400` `VALIDATION_ERROR` with `fieldErrors` and no TODO data, `limit = 0` is accepted, and out-of-range `offset` returns an empty `200` `items` array with accurate metadata per `[data-model.md](./data-model.md)` `Page.items`, `Page.total`, `Page.limit`, `Page.offset` (depends on T011, T012, T013)
- [x] T015 [US2] Ensure `api/src/services/todoService.ts` `listTodos` returns page `items` and `total` from a consistent snapshot with deterministic newest-first ordering (`createdAt` desc, `id` desc tie-break) and accurate metadata under concurrent changes so all US2 integration and contract tests pass per `[data-model.md](./data-model.md)` `Todo.id`, `Todo.createdAt`, `Page.items`, `Page.total`, `Page.limit`, `Page.offset` (depends on T012)

**Checkpoint**: User Story 2 API pagination behavior is fully verified and contract-conformant

---

## Phase 5: User Story 3 - Stay Consistent When the List Changes (Priority: P3)

**Goal**: Deleting the only TODO on the last page moves the user to the last non-empty page; deleting the only TODO shows an empty first page with disabled controls; adding a TODO from a later page places the newest TODO on the first page and increments the total; stale page numbers resolve to a valid page or empty first page with accurate page information.

**Independent Test**: Seed 11 TODOs, navigate to page 2 (single TODO), delete it and confirm the user lands on page 1 with its TODOs; delete all TODOs and confirm empty first page with disabled controls; from page 2 add a TODO and confirm page 1 shows it with total incremented; shrink the list externally so the remembered page no longer exists and confirm clamping to the last valid page, in both mobile and desktop Playwright projects.

### Tests for User Story 3 (write first, ensure they FAIL before implementation) ⚠️

- [x] T016 [P] [US3] Add web-app unit/component tests in `web-app/tests/pagination.test.ts` and `web-app/tests/TodoListPageConsistency.test.tsx` for `clampOffset` (stale offset beyond total, total zero, last page with a single item), paginated API client query-string construction, returning from the delete page with a saved offset and clamping to the last non-empty page, deleting all TODOs showing the empty first page with disabled controls, adding from a later page resetting to page 1 with new TODO and incremented total, refetching when the current page no longer exists, and returning from edit/view with a valid page per `[data-model.md](./data-model.md)` `Page.offset`, `Page.limit`, `Page.total`, `Page.items` and client page-state behavior
- [x] T017 [P] [US3] Add Playwright E2E tests in `web-app/e2e/todos-pagination-consistency.spec.ts` (runs in both mobile and desktop projects) for: deleting the only TODO on the last page lands on the previous non-empty page; deleting the only TODO in the list shows empty first page with zero total and disabled controls; adding a TODO while on a later page shows the new TODO on the first page with total incremented by one; external deletion making the current page nonexistent clamps to a valid page; edit/delete return to the list shows a valid page reflecting the change

### Implementation for User Story 3

- [x] T018 [US3] Implement stale-page clamping and recovery in `web-app/src/pages/TodoListPage.tsx` using `clampOffset` from `web-app/src/lib/pagination.ts` and the remembered offset in `web-app/src/state/listPageState.ts`: when a response reports `offset >= total` with `total > 0`, store/refetch the clamped last non-empty page; when `total === 0`, reset offset to `0` and show the empty first page; preserve the list offset across SPA navigation to delete/edit/view pages, per `[data-model.md](./data-model.md)` `Page.offset`, `Page.limit`, `Page.total`, `Page.items` (depends on T016, T017)
- [x] T019 [US3] Reset the list offset to `0` after a successful add in `web-app/src/pages/TodoListPage.tsx` (newest TODO visible on first page, total +1) and ensure returning from `web-app/src/pages/TodoDeletePage.tsx` after confirming a delete restores the saved list offset so the list clamps to the previous non-empty page (or empty first page when none remain), per `[data-model.md](./data-model.md)` `Page.total`, `Page.offset` (depends on T018)

**Checkpoint**: All three user stories are independently functional and consistent across changes

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Cross-cutting consistency, accessibility, persistence verification, and full validation

- [x] T020 [P] Audit and update existing specs/tests that assume an unbounded array or single page: `web-app/e2e/todos-add-view.spec.ts`, `web-app/e2e/todos-edit.spec.ts`, `web-app/e2e/todos-delete.spec.ts`, and existing web-app/API tests, resetting list page state between tests and using `PaginatedTodos` fixtures so new TODOs appear on page 1 and row lookups remain reliable across multi-page data
- [x] T021 [P] Review and polish accessibility and mobile-first Tailwind styling in `web-app/src/components/PaginationControls.tsx`, `web-app/src/pages/TodoListPage.tsx`, and `web-app/src/index.css`: accessible names, `aria-live` page/total status, keyboard operation, focus states, disabled semantics, and usability only at mobile (390×844) and desktop (1440×900) viewports
- [x] T022 [P] Verify persistence and ordering across refresh/restart per `[quickstart.md](./quickstart.md)` scenario 3: after adding TODOs and restarting the API, paging through all pages yields every persisted TODO exactly once in newest-created-first order with accurate total and deleted TODOs stay gone; add automated coverage or document the verification in `web-app/e2e/todos-pagination.spec.ts` / `api/tests/integration/todos-list-pagination.test.ts`
- [x] T023 Run all validation scenarios from `specs/002-todo-list-pagination/quickstart.md` and all root quality gates (`pnpm contract:lint`, `pnpm contract:types`, `pnpm lint`, `pnpm fmt:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`), fixing failures in the relevant workspace files until every gate passes and checking SC-006 page-change timing (depends on T020, T021, T022)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — T001 must complete first to satisfy contract-first governance before any handler, client, or feature test is implemented
- **Foundational (Phase 2)**: Depends on T001 — blocks all user stories. T002, T003, T004, and T005 touch different files and can run in parallel; T006 depends on T002 and T003
- **User Stories (Phase 3+)**: All depend on Phase 2 completion
  - **US1 (P1)** after Phase 2
  - **US2 (P2)** after Phase 2; refines API validation/service behavior shared with US1
  - **US3 (P3)** after US1; builds on `TodoListPage`, pagination helpers, and list state
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Phase 2 — delivers the catalog browsing MVP; its component tests can mock the paginated API, while its Playwright tests rely on the Phase 2 API foundation
- **User Story 2 (P2)**: Can start after Phase 2 — verifies and hardens API pagination semantics and contract alignment; independent of web-app UI work
- **User Story 3 (P3)**: Can start after US1 — extends `TodoListPage` list state and delete return behavior; API behavior it relies on is provided by Phases 1–2 and hardened by US2

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- API validation/service before route integration
- Typed client/page helpers before list page UI
- UI component (`PaginationControls`) before list page integration
- Story complete and its tests passing before moving to the next priority

### Parallel Opportunities

- Phase 2: T002, T003, T004, T005 touch different files and can run in parallel; T006 follows T002/T003
- US1: T007 (component tests) and T008 (Playwright spec) are different files in parallel; T009 (component) can run in parallel with test authoring, then T010 integrates
- US2: T011, T012, T013 are different test files and can run in parallel; implementation tasks T014 and T015 touch different source files and can run in parallel after tests are written
- US3: T016 and T017 are different test files in parallel; T018 and T019 both touch `TodoListPage.tsx`/delete-page concerns and should be sequenced after tests
- Polish: T020, T021, and T022 touch different files/areas and can run in parallel; T023 runs last

---

## Parallel Example: User Story 1

```bash
# Launch tests for User Story 1 together (different files):
Task: "Component tests in web-app/tests/PaginationControls.test.tsx and web-app/tests/TodoListPage.test.tsx"
Task: "Playwright E2E in web-app/e2e/todos-pagination.spec.ts"

# Then component implementation and list page integration:
Task: "Create web-app/src/components/PaginationControls.tsx"
Task: "Update web-app/src/pages/TodoListPage.tsx to render paged TODOs and controls"
```

## Parallel Example: User Story 2

```bash
# Launch API tests together (different files):
Task: "Unit tests in api/tests/unit/paginationValidation.test.ts"
Task: "Integration tests in api/tests/integration/todos-list-pagination.test.ts"
Task: "Contract tests in api/tests/contract/todos-list-pagination.test.ts"

# Then harden implementation in parallel:
Task: "Strict validation in api/src/lib/paginationValidation.ts and api/src/routes/todos.ts"
Task: "Consistent snapshot paging in api/src/services/todoService.ts"
```

## Parallel Example: User Story 3

```bash
# Launch consistency tests together (different files):
Task: "Unit/component tests in web-app/tests/pagination.test.ts and web-app/tests/TodoListPageConsistency.test.tsx"
Task: "Playwright E2E in web-app/e2e/todos-pagination-consistency.spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (promote contract, lint, regenerate types)
2. Complete Phase 2: Foundational (paginated API parser/service/route, typed client, page helpers)
3. Complete Phase 3: User Story 1 (pagination controls + paged list page + tests)
4. **STOP and VALIDATE**: Test User Story 1 independently (web-app component + Playwright mobile and desktop)
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → paginated contract and plumbing ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → verify API pagination contract/validation edge cases
4. Add User Story 3 → Test independently → verify add/delete/stale-page consistency
5. Complete Polish phase and run `quickstart.md` validation + all quality gates

### Parallel Team Strategy

1. Team completes Setup + Foundational together
2. After Foundational:
   - Developer A: User Story 1 (SPA paging UI, controls, component/Playwright tests)
   - Developer B: User Story 2 (API pagination validation/contract/integration tests and hardening)
3. After US1: Developer C (or A) completes User Story 3 consistency edge cases; finally run Polish

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group using Conventional Commits
- Stop at any checkpoint to validate story independently
- Constrained fields and validation rules are canonically defined in `data-model.md`; implementing tasks cite `Todo.id`, `Todo.description`, `Todo.createdAt`, `Todo.updatedAt`, `Page.items`, `Page.total`, `Page.limit`, `Page.offset`, and request parameters `limit`/`offset` instead of duplicating them
- No Prisma schema change or migration is needed; the existing `Todo` model and `createdAt` index are reused

---

## Phase 7: Convergence

- [x] T024 Add unit tests for `listTodos` query-string construction in `web-app/tests/todosApi.test.ts` covering no parameters, `limit` only, `offset` only, and both parameters so the omitted/default branches in `web-app/src/api/todos.ts` are verified per T016 and research.md decision 4 (partial)
- [x] T025 Add an automated API list latency verification or documented benchmark for normal single-list usage in `api/tests/integration/todos-list-pagination.test.ts` (or a dedicated benchmark script), asserting p95 list latency stays under 200 ms with bounded `take`/`skip` queries per plan.md Performance Goals (partial)
