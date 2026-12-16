---
description: "Task list for Shareable Pagination Configuration in the TODO List URL implementation"
---

# Tasks: Shareable Pagination Configuration in the TODO List URL

**Input**: Design documents from `/specs/003-shareable-pagination-url/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/url-query-contract.md, quickstart.md

**Tests**: Included because the feature specification acceptance scenarios, plan, and constitution Principle IV (NON-NEGOTIABLE) require automated Vitest unit/contract/component tests and Playwright E2E coverage at mobile and desktop viewports for every FR and AS.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions
- **Contract alignment**: URL parameter names `limit` and `offset`, default `10`/`0`, and maximum `100` are bound to canonical `contracts/openapi.yaml` and documented in `specs/003-shareable-pagination-url/contracts/url-query-contract.md`; root OpenAPI and API workspace remain unchanged

## Path Conventions

- **Monorepo root**: `contracts/`, `package.json`, `pnpm-workspace.yaml`, tooling configs
- **API workspace**: `api/src/`, `api/tests/`, `api/prisma/` (unchanged by this feature)
- **Web-app workspace**: `web-app/src/`, `web-app/tests/`, `web-app/e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Confirm the unchanged contract-first baseline and tooling before frontend implementation

- [x] T001 Verify the canonical OpenAPI contract `contracts/openapi.yaml` (unchanged) declares `components.parameters.Limit` named `limit` with default `10` and maximum `100` and `components.parameters.Offset` named `offset` with default `0`; run `pnpm contract:lint` and `pnpm contract:types` from the repository root and confirm generated types have no drift before any web-app code is edited

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: URL query parsing/normalization/serialization helpers and contract-alignment tests shared by all user stories

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

### Tests for Foundational Helpers (write first, ensure they FAIL before implementation) ⚠️

- [x] T002 [P] Add unit tests in `web-app/tests/listUrlParams.test.ts` for URL parsing/normalization/serialization: missing parameters default to `limit=10`/`offset=0`; valid custom values including `limit=100` and `limit=0`; per-field invalid fallback for negative, decimal, non-numeric, empty, repeated, above-maximum, and unsafe-integer values; canonical serialization always emits exactly one `limit` and one `offset`, canonicalizes leading zeros, preserves unrelated query parameters in order, and appends `limit` then `offset`; canonical equality detection; and `listPathWithSearch` returns `/` for empty search and `/?...` for non-empty search, per `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and `Shareable List URL` rules and `[contracts/url-query-contract.md](./contracts/url-query-contract.md)`
- [x] T003 [P] Add contract-alignment test in `web-app/tests/urlContractAlignment.test.ts` reading `contracts/openapi.yaml` and asserting the web-app URL helper constants for parameter names (`limit`/`offset`), default `limit` (`10`), maximum `limit` (`100`), and default `offset` (`0`) match `components.parameters.Limit` and `components.parameters.Offset` per `[contracts/url-query-contract.md](./contracts/url-query-contract.md)` and spec FR-001/FR-018

### Implementation for Foundational Helpers

- [x] T004 Implement `web-app/src/lib/listUrlParams.ts`: export `LIST_LIMIT_PARAM = 'limit'`, `LIST_OFFSET_PARAM = 'offset'`, `DEFAULT_LIMIT = 10` (reuse `PAGE_SIZE` if appropriate), `MAX_LIMIT = 100`, `DEFAULT_OFFSET = 0`; implement `parseListPagination(search)` with single-value `/^\d+$/` safe-integer validation and per-field contract-default fallback; implement `canonicalListSearch(current, config)` preserving unrelated params and appending canonical `limit` then `offset`; implement canonical equality check and `listPathWithSearch(search)`; follow validation/default/canonical rules for `[data-model.md](./data-model.md)` `Pagination Configuration.limit` and `Pagination Configuration.offset` and the URL serialization contract in `[data-model.md](./data-model.md)` `Shareable List URL`

**Checkpoint**: URL helper contract and contract-alignment tests are ready and pass; user story implementation can begin

---

## Phase 3: User Story 1 - Open a Shared TODO List URL With Pagination Configuration (Priority: P1) 🎯 MVP

**Goal**: Opening, reloading, or sharing a TODO list URL with `limit` and `offset` loads the requested page size and starting position, shows the matching TODO slice/page information, canonicalizes missing/invalid values in the URL via history replace, and preserves existing loading/empty/error and row rendering behavior.

**Independent Test**: Open `/`, `/?limit=5&offset=5`, `/?limit=100&offset=0`, and invalid URLs such as `/?limit=101&offset=10`, `/?limit=-1&offset=-5`, `/?limit=1.5&offset=abc`, repeated/leading-zero params, and `/?limit=0` in a fresh session; confirm the correct config/slice loads, URL settles to canonical `limit`/`offset`, reload preserves config, and copied URL reproduces the same slice in a fresh context, in both mobile and desktop Playwright projects.

### Tests for User Story 1 (write first, ensure they FAIL before implementation) ⚠️

- [x] T005 [P] [US1] Update `web-app/tests/TodoListPage.test.tsx` helper and tests to render `TodoListPage` with `MemoryRouter` `initialEntries` plus a location observer: assert default `/` canonicalizes (replace) to `/?limit=10&offset=0`; direct URLs `/?limit=25&offset=50` request `/api/v1/todos?limit=25&offset=50` and render corresponding metadata/rows; invalid/repeated/empty/negative/fractional/above-max params normalize per field; leading zeros canonicalize; `/?limit=0` shows empty items with accurate total and disabled controls; unrelated query params are preserved; existing loading, empty, storage-error, retry, and per-row action rendering remain intact; remove `resetListOffset` usage from this file
- [x] T006 [P] [US1] Add Playwright E2E coverage in `web-app/e2e/todos-pagination-url.spec.ts` (runs in both mobile 390×844 and desktop 1440×900 projects) seeding >20 TODOs: direct `/?limit=5&offset=5` loads the exact API slice/page status with custom limit; reload restores the same config/slice; a copied configured URL opened in a fresh browser context/tab shows the same config/slice; `/` canonicalizes to `/?limit=10&offset=0`; invalid/repeated/leading-zero values normalize and settle in the URL; unrelated `?foo=bar` is preserved; custom `limit` is honored rather than defaulted

### Implementation for User Story 1

- [x] T007 [US1] Update `web-app/src/pages/TodoListPage.tsx` to derive list pagination from `useSearchParams` via `parseListPagination`, canonicalize non-canonical URLs with `canonicalListSearch` and `setSearchParams(..., { replace: true })`, fetch `listTodos({ limit, offset })` using URL-derived values, sync response metadata, preserve existing loading/empty/error/retry and table rendering (including existing display of `Todo.id`, `Todo.description`, `Todo.createdAt`, `Todo.updatedAt` per `[specs/002-todo-list-pagination/data-model.md](../002-todo-list-pagination/data-model.md)`), and keep existing Previous/Next controls functional by updating the URL (with basic fetch suppression so canonicalization does not cause redundant requests) per `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and `Shareable List URL`
- [x] T008 [US1] Remove the obsolete in-memory state module `web-app/src/state/listPageState.ts`; remove its imports/reset calls from `web-app/tests/setup.ts` and update remaining references in `web-app/tests/TodoListPageConsistency.test.tsx` so the list page and test suite use the URL as the only pagination source of truth (depends on T005, T007)

**Checkpoint**: User Story 1 is fully functional and independently testable (MVP)

---

## Phase 4: User Story 2 - Keep the URL Synchronized While Navigating Pages (Priority: P2)

**Goal**: Previous/next controls update the URL while retaining `limit` and preserving unrelated params, browser back/forward restore the matching URL configuration and TODO page, normalization/clamping uses history replace, and rapid navigation never applies stale responses.

**Independent Test**: Open a multi-page list, use Next twice and Previous once, observe URL and displayed TODO slice after each action; use browser Back/Forward and confirm both URL and page slice restore; repeat with a custom `limit` (step equals `limit`) and with an unrelated query param; verify a normalized `/` load does not add an extra history entry, in both mobile and desktop Playwright projects.

### Tests for User Story 2 (write first, ensure they FAIL before implementation) ⚠️

- [x] T009 [P] [US2] Extend `web-app/tests/TodoListPage.test.tsx` for URL navigation and history behavior: Next/Previous update the URL via push (`limit` retained, unrelated params preserved), custom `limit=5` steps offset by 5, changing the URL query (simulating back/forward/location change) triggers a fetch for the new config, rapid successive navigation/late responses do not overwrite the newer page, and canonical normalization uses replace rather than adding a navigation entry
- [x] T010 [P] [US2] Extend `web-app/e2e/todos-pagination-url.spec.ts` with navigation/history scenarios (mobile and desktop): Next/Previous update URL `offset` and displayed slice, page changes complete within 2 seconds after awaiting updated page status (SC-003), custom `limit` retained and used as step, browser Back/Forward restore prior URL and TODO page, initial normalization does not add an extra history entry (Back exits/returns as expected), and unrelated query params are retained across page navigation

### Implementation for User Story 2

- [x] T011 [US2] Update Previous/Next handling in `web-app/src/pages/TodoListPage.tsx` to compute the next offset from the effective URL `limit`/`offset` (`Previous = max(0, offset - limit)`, `Next = offset + limit`), update the URL via `setSearchParams` without `replace` (push history entry) while preserving `limit` and unrelated params, sync `PaginationControls` from URL/response metadata, and drive fetches from the URL effect rather than direct load calls, per `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and history semantics in `[data-model.md](./data-model.md)` `Shareable List URL` (depends on T009, T010)
- [x] T012 [US2] Harden URL-driven loading in `web-app/src/pages/TodoListPage.tsx` with a cancellation/request-version guard so back/forward or rapid navigation never applies stale responses, ensure canonicalization uses `{ replace: true }` and avoids redundant replace/fetch loops, and make Retry/error handling re-fetch using the current canonical URL configuration per `[data-model.md](./data-model.md)` `Pagination Configuration.limit` and `Pagination Configuration.offset` (depends on T011)

**Checkpoint**: User Story 2 is fully functional and independently testable

---

## Phase 5: User Story 3 - Preserve Pagination Configuration Across Other TODO Actions (Priority: P3)

**Goal**: Out-of-range offsets clamp to the last valid page with an updated URL; empty lists/`limit=0` settle offset to 0; adding a TODO resets offset to 0 while keeping the configured limit; row view/edit/delete links carry the list query string and return navigation preserves it so edit/delete/add workflows keep URL and effective page consistent.

**Independent Test**: Open a configured later page (`/?limit=5&offset=10` or `/?limit=10&offset=10`), verify out-of-range URL clamping and URL update, add a TODO and confirm `offset=0` with `limit` retained, use View/Edit/Delete and return links/Cancel/Save/Delete and confirm the configured list URL is restored, delete the last TODO on the last page and confirm clamp to the previous non-empty page with updated URL, and delete all TODOs to confirm empty first page with `offset=0`, in both mobile and desktop Playwright projects.

### Tests for User Story 3 (write first, ensure they FAIL before implementation) ⚠️

- [x] T013 [P] [US3] Update `web-app/tests/TodoListPageConsistency.test.tsx` to URL-driven consistency tests: opening `/?limit=10&offset=10` restores that page; `/?limit=10&offset=20` with 11 total fetches offset 20 then clamps to offset 10, displays the last page, and replaces the URL to `offset=10`; delete return from `/todos/:id/delete?limit=10&offset=10` preserves search, returns to list, clamps to previous non-empty page and updates URL; deleting all TODOs settles `offset=0`; adding from a later page preserves custom `limit`, resets `offset=0`, reloads first page, and updates URL; row View/Edit/Delete links include the current list search string; cite `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and `Shareable List URL` state transitions
- [x] T014 [P] [US3] Extend `web-app/tests/TodoViewPage.test.tsx`, `web-app/tests/TodoEditPage.test.tsx`, and `web-app/tests/TodoDeletePage.test.tsx` to assert Back/Cancel/Save/Delete-complete return targets preserve a list search string such as `?limit=25&offset=50&foo=bar` and still return to `/` when no search is present, per `[data-model.md](./data-model.md)` `Shareable List URL` return navigation rules
- [x] T015 [P] [US3] Extend `web-app/e2e/todos-pagination-url.spec.ts` (mobile and desktop) with out-of-range URL clamp (`/?limit=10&offset=999` -> last non-empty offset, URL updated), empty-list `offset=0` URL, `limit=0&offset=20` -> `limit=0&offset=0`, View/Edit/Delete return preserving configured list URL, delete last TODO on last page clamping and updating URL, and Add from a later page resetting `offset=0` while keeping custom `limit`
- [x] T016 [P] [US3] Update `web-app/e2e/todos-pagination-consistency.spec.ts` (and URL assertions in `web-app/e2e/todos-pagination.spec.ts`) to assert canonical/effective URLs for existing consistency flows: add resets to first page, delete last TODO clamps to previous page, delete all shows empty first page, external shrink clamps to valid page, and edit/delete return restores a valid configured page

### Implementation for User Story 3

- [x] T017 [US3] Implement out-of-range offset and empty/zero-limit normalization in `web-app/src/pages/TodoListPage.tsx`: when response `total === 0` or `limit <= 0` set effective offset `0`; when `total > 0`, `limit > 0`, and requested `offset >= total` compute `clampOffset(offset, limit, total)` from `web-app/src/lib/pagination.ts`, replace the URL with canonical effective `limit`/`offset`, and fetch/display that effective page without loops while preserving loading/empty/error/retry states per `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and `Shareable List URL` lifecycle (depends on T013, T015)
- [x] T018 [US3] Update add and row-action navigation in `web-app/src/pages/TodoListPage.tsx` (`web-app/src/lib/listUrlParams.ts` `listPathWithSearch` helper as needed) so adding a TODO replaces URL with `offset=0` retaining `limit` and unrelated params (reloading the first page even if already at offset 0), and each row View/Edit/Delete link appends the current `location.search`; update `web-app/src/pages/TodoViewPage.tsx`, `web-app/src/pages/TodoEditPage.tsx`, and `web-app/src/pages/TodoDeletePage.tsx` to use `listPathWithSearch(useLocation().search)` for Back, Cancel, Save, and Delete-complete return navigation per `[data-model.md](./data-model.md)` `Pagination Configuration.limit`, `Pagination Configuration.offset`, and `Shareable List URL` return navigation (depends on T013, T014, T015, T016, T017)

**Checkpoint**: All three user stories are independently functional and consistent across changes

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Cross-cutting cleanup, accessibility/viewport verification, and full validation

- [x] T019 [P] Audit and update remaining web-app specs/tests affected by canonical URLs or removed in-memory state: `web-app/e2e/todos-add-view.spec.ts`, `web-app/e2e/todos-edit.spec.ts`, `web-app/e2e/todos-delete.spec.ts`, and any remaining `web-app/tests/*.test.tsx`; confirm no references to `web-app/src/state/listPageState.ts` remain and row-action/add/view/edit/delete journeys work with canonical list URLs
- [x] T020 [P] Verify accessibility and mobile-first usability of URL-driven pagination at mobile (390×844) and desktop (1440×900) viewports: pagination controls, labels, `aria-live` status, disabled states, focus styling, and error/empty states remain usable with custom `limit` and malformed/out-of-range URLs; adjust only `web-app/src/components/PaginationControls.tsx` or `web-app/src/pages/TodoListPage.tsx` if a regression is found
- [x] T021 Run all validation scenarios in `specs/003-shareable-pagination-url/quickstart.md` and all root quality gates (`pnpm contract:lint`, `pnpm contract:types`, `pnpm lint`, `pnpm fmt:check`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`), fix any failures in `web-app` files without changing `api` or `contracts/openapi.yaml`, and confirm SC-001 through SC-008 (depends on T019, T020)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — T001 confirms the unchanged contract/tooling baseline before frontend edits
- **Foundational (Phase 2)**: Depends on T001 — blocks all user stories. T002 and T003 are different test files and can run in parallel; T004 follows and makes both pass
- **User Stories (Phase 3+)**: All depend on Phase 2 completion; within each story write tests first and verify they fail before implementation
  - **US1 (P1)** after Phase 2
  - **US2 (P2)** after Phase 2 (sequential after US1 in practice because it modifies the same `TodoListPage` and test files)
  - **US3 (P3)** after Phase 2 (sequential after US2 in practice because it builds on URL navigation and modifies `TodoListPage`, row-action pages, and URL E2E specs)
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Phase 2 — direct URL load/share/reload/normalization MVP; requires the URL helper from Phase 2
- **User Story 2 (P2)**: Can start after Phase 2 — extends the URL-driven list page from US1 with history/back-forward and concurrency hardening; should be delivered after US1
- **User Story 3 (P3)**: Can start after Phase 2 — extends URL-driven pagination from US1/US2 to row actions, add/delete consistency, and clamping; should be delivered after US2

### Within Each User Story

- Tests (if included) MUST be written and FAIL before implementation
- Foundational URL helper and contract alignment tests pass before story work
- List URL loading/canonicalization before navigation/history hardening before mutation/return navigation
- Story complete and its tests passing before moving to the next priority

### Parallel Opportunities

- Phase 2: T002 and T003 are separate test files and can run in parallel; T004 follows
- US1: T005 and T006 are different test files and can run in parallel; T007 then T008
- US2: T009 and T010 are different test files and can run in parallel; T011 then T012 (both `TodoListPage.tsx`, sequenced)
- US3: T013, T014, T015, and T016 touch different test files and can run in parallel; T017 then T018 (both touch `TodoListPage.tsx`/return pages, sequenced)
- Polish: T019 and T020 touch different areas/files and can run in parallel; T021 runs last

---

## Parallel Example: User Story 1

```bash
# Launch US1 tests together (different files):
Task: "Update component tests in web-app/tests/TodoListPage.test.tsx"
Task: "Add Playwright E2E URL tests in web-app/e2e/todos-pagination-url.spec.ts"

# Then implement URL-driven loading and remove in-memory state:
Task: "Update web-app/src/pages/TodoListPage.tsx for URL-driven pagination"
Task: "Remove web-app/src/state/listPageState.ts and stale test references"
```

## Parallel Example: User Story 2

```bash
# Launch US2 tests together (different files):
Task: "Extend component tests in web-app/tests/TodoListPage.test.tsx for navigation/history"
Task: "Extend E2E tests in web-app/e2e/todos-pagination-url.spec.ts for navigation/back-forward"

# Then implement sequenced list page changes:
Task: "Update Previous/Next URL history handling in web-app/src/pages/TodoListPage.tsx"
Task: "Harden stale-response cancellation and replace guards in web-app/src/pages/TodoListPage.tsx"
```

## Parallel Example: User Story 3

```bash
# Launch US3 tests together (different files):
Task: "Update web-app/tests/TodoListPageConsistency.test.tsx for URL clamping/mutations"
Task: "Extend web-app/tests/TodoViewPage.test.tsx, TodoEditPage.test.tsx, TodoDeletePage.test.tsx return-search tests"
Task: "Extend web-app/e2e/todos-pagination-url.spec.ts for clamping/row-action/add/delete flows"
Task: "Update web-app/e2e/todos-pagination-consistency.spec.ts URL assertions"

# Then implement sequenced list page and return-navigation changes:
Task: "Implement out-of-range/empty offset normalization in web-app/src/pages/TodoListPage.tsx"
Task: "Implement add reset, query-preserving row links, and detail/edit/delete return navigation"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001)
2. Complete Phase 2: Foundational URL helper + tests (T002–T004)
3. Complete Phase 3: User Story 1 (T005–T008)
4. **STOP and VALIDATE**: Test US1 independently (direct/shared URL load, reload, canonicalization, invalid normalization, custom limit, copied URL in fresh context)
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → URL helper ready with contract alignment
2. Add User Story 1 → direct shared URL experience works → deploy/demo (MVP!)
3. Add User Story 2 → previous/next and browser history synchronization works
4. Add User Story 3 → row actions, add/delete consistency, clamping, and query preservation work
5. Complete Polish → full quickstart and all quality gates pass

### Parallel Team Strategy

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A owns US1 (and then US2/US3 list page changes in sequence to avoid file conflicts)
   - Developer B can author the parallel test files for US2/US3 and row-action page return changes after US1 URL contract is stable
3. Each story is validated at its checkpoint before moving to the next priority

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently testable at its checkpoint
- Verify tests fail before implementing tasks in each story
- Commit after each task or logical group with Conventional Commits; commitlint must pass
- No API, Prisma, generated-type, root OpenAPI, or dependency changes are required; keep `contracts/openapi.yaml` and `api/` untouched
- Avoid: editing `TodoListPage.tsx` in parallel across tasks, dropping unrelated query parameters, using custom URL parameter names instead of `limit`/`offset`, or relying on in-memory/session storage
