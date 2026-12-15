---
description: "Task list for TODO List Application implementation"
---

# Tasks: TODO List Application

**Input**: Design documents from `/specs/001-todo-list/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md,
data-model.md, contracts/

**Tests**: Included because constitution Principle IV (NON-NEGOTIABLE) and the plan require
automated Vitest (unit/integration/contract) and Playwright E2E coverage for every FR/AS at mobile
and desktop viewports.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing
of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions
- **Contract-first**: `contracts/openapi.yaml` (promoted to root `contracts/openapi.yaml`) is
  authored and validated before any handler, client, or test implementation (Principle I)

## Path Conventions

- **Monorepo root**: `contracts/`, `package.json`, `pnpm-workspace.yaml`, tooling configs
- **API workspace**: `api/src/`, `api/tests/`, `api/prisma/`
- **Web-app workspace**: `web-app/src/`, `web-app/tests/`, `web-app/e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create root workspace scaffold in `pnpm-workspace.yaml` (only `api` and `web-app`),
  root `package.json` with aggregate gate scripts (`lint`, `fmt:check`, `typecheck`, `test`,
  `test:e2e`, `contract:lint`, `contract:types`), and `.gitignore`
- [x] T002 [P] Add root tooling config: `commitlint.config.mjs` (Conventional Commits),
  Vite+ Oxlint and Oxfmt configuration files, and workspace package scripts wiring
- [x] T003 [P] Initialize `api` workspace TypeScript strict project in `api/package.json`,
  `api/tsconfig.json` (`strict: true`), installing Express 5, Prisma, Zod, Supertest, Vitest, and
  Vite+ dev tooling per `specs/001-todo-list/plan.md`
- [x] T004 [P] Initialize `web-app` workspace TypeScript strict project in `web-app/package.json`,
  `web-app/tsconfig.json` (`strict: true`), `web-app/vite.config.ts` (React, Tailwind CSS, `/api`
  proxy to `http://localhost:3000`), and `web-app/index.html`, installing React 19,
  `react-router`, Tailwind CSS, testing-library, Vitest, and Playwright per `plan.md`
- [x] T005 Promote the reviewed OpenAPI 3.2.1 contract from
  `specs/001-todo-list/contracts/openapi.yaml` to canonical `contracts/openapi.yaml` and configure
  `contract:lint` (`@redocly/cli`) plus `contract:types` (`openapi-typescript` generating
  `api/src/generated/openapi.d.ts` and `web-app/src/generated/openapi.d.ts`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T006 Create Prisma schema `api/prisma/schema.prisma` with the `Todo` model and generate the
  initial PostgreSQL migration in `api/prisma/migrations/` plus `api/.env.example`; field
  constraints per `[data-model.md](./data-model.md)` `Todo.id`, `Todo.description`,
  `Todo.createdAt`, `Todo.updatedAt`
- [x] T007 [P] Create Prisma client singleton in `api/src/lib/prisma.ts`
- [x] T008 [P] Create Zod request validation schemas in `api/src/lib/todoValidation.ts` per
  `[data-model.md](./data-model.md)` `Todo.description` and contract request schemas
- [x] T009 [P] Create Express app factory `api/src/app.ts`, server entrypoint `api/src/server.ts`,
  JSON error envelope middleware `api/src/middleware/errorHandler.ts` matching
  `ErrorResponse` in `contracts/openapi.yaml`, and base router mount in `api/src/routes/todos.ts`
  at `/api/v1/todos`
- [x] T010 [P] Create API test infrastructure: `api/vitest.config.ts`, test database
  migrate/cleanup helpers in `api/tests/helpers/db.ts`, and Ajv contract schema validator helper
  in `api/tests/helpers/openapi.ts`
- [x] T011 [P] Create typed API client in `web-app/src/api/todos.ts` using generated types from
  `web-app/src/generated/openapi.d.ts` covering all contract operations and normalizing
  `ErrorResponse`
- [x] T012 [P] Create SPA shell in `web-app/src/main.tsx`, `web-app/src/index.css` (Tailwind
  mobile-first base), `web-app/src/App.tsx` (router shell with not-found route), shared
  `web-app/src/components/Layout.tsx`, and `web-app/src/pages/NotFoundPage.tsx`
- [x] T013 [P] Create Playwright config `web-app/playwright.config.ts` with exactly two viewport
  projects (mobile e.g. 390×844, desktop e.g. 1440×900) and `webServer` entries starting API and
  web-app per `plan.md`

**Checkpoint**: Foundation ready - user story implementation can now begin

---

## Phase 3: User Story 1 - Add and View TODOs (Priority: P1) 🎯 MVP

**Goal**: Users can open the TODO list, add TODOs with validation, see all persisted TODOs newest
first with an actions column (view, edit, delete), and open a dedicated read-only view page.

**Independent Test**: Add a TODO on `/`, refresh/restart, see it persisted with dates and actions
column; select view and land on `/todos/:id` without full reload; validation rejects blank input;
mobile and desktop Playwright projects pass.

### Tests for User Story 1 (write first, ensure they FAIL before implementation)

- [x] T014 [P] [US1] Contract tests for `GET /todos`, `POST /todos`, `GET /todos/{todoId}` and
  `400`/`404` error responses against `contracts/openapi.yaml` in
  `api/tests/contract/todos-list-create-get.test.ts`
- [x] T015 [P] [US1] Integration tests for create/list/get, whitespace trimming, validation
  rejection, newest-first ordering, and persistence across app instances in
  `api/tests/integration/todos-create-list-get.test.ts` using the test PostgreSQL database
- [x] T016 [P] [US1] Web-app unit/component tests for list add form, validation feedback, actions
  column (view/edit/delete), and view page rendering in `web-app/tests/TodoListPage.test.tsx` and
  `web-app/tests/TodoViewPage.test.tsx`
- [x] T017 [P] [US1] Playwright E2E tests for add/list/view journeys, empty-description
  validation, SPA navigation without full reload, direct URL refresh, and not-found view in
  `web-app/e2e/todos-add-view.spec.ts` (runs in both mobile and desktop projects)

### Implementation for User Story 1

- [x] T018 [US1] Implement Prisma-backed list/create/get operations in
  `api/src/services/todoService.ts` conforming to `[data-model.md](./data-model.md)` `Todo.id`,
  `Todo.description`, `Todo.createdAt`, `Todo.updatedAt` and the ordering rule in `data-model.md`
- [x] T019 [US1] Implement `GET /todos`, `POST /todos`, and `GET /todos/{todoId}` handlers in
  `api/src/routes/todos.ts` with request validation, `201`/`200`/`400`/`404`/`500` mapping per
  `contracts/openapi.yaml`
- [x] T020 [US1] Implement TODO list view in `web-app/src/pages/TodoListPage.tsx` (add form,
  loading/error/validation states, table rows showing description, creation date, updated date,
  and actions column containing view/edit/delete links) and register `/` in `web-app/src/App.tsx`
- [x] T021 [US1] Implement read-only view page in `web-app/src/pages/TodoViewPage.tsx` (description,
  creation date, updated date, back link, not-found handling) and register `/todos/:id` in
  `web-app/src/App.tsx`

**Checkpoint**: User Story 1 is fully functional and testable independently (MVP)

---

## Phase 4: User Story 2 - Update a TODO Description (Priority: P2)

**Goal**: Users can open the dedicated edit page for a TODO, update its description, see the
updated date refresh while creation date stays unchanged, or cancel without changes.

**Independent Test**: Create a TODO via API/UI, open `/todos/:id/edit`, verify prefilled
description, save a change and confirm persisted new description with unchanged creation date and
refreshed updated date, cancel discards changes, blank updates are rejected, and both viewports
pass.

### Tests for User Story 2 (write first, ensure they FAIL before implementation)

- [x] T022 [P] [US2] Contract tests for `PATCH /todos/{todoId}` success, validation error, and
  not-found responses against `contracts/openapi.yaml` in
  `api/tests/contract/todos-update.test.ts`
- [x] T023 [P] [US2] Integration tests for description update, creation-date immutability,
  updated-date refresh (including unchanged-description save), whitespace handling, and missing
  TODO in `api/tests/integration/todos-update.test.ts`
- [x] T024 [P] [US2] Web-app component tests for edit page prefill, save, cancel, validation
  feedback, and not-found handling in `web-app/tests/TodoEditPage.test.tsx`
- [x] T025 [P] [US2] Playwright E2E tests for edit page navigation, save persistence, cancel
  discard, validation, and direct URL refresh in `web-app/e2e/todos-edit.spec.ts` (mobile and
  desktop projects)

### Implementation for User Story 2

- [x] T026 [US2] Implement TODO update operation in `api/src/services/todoService.ts` conforming to
  `[data-model.md](./data-model.md)` `Todo.id`, `Todo.description`, `Todo.createdAt`,
  `Todo.updatedAt` and the lifecycle rules in `data-model.md`
- [x] T027 [US2] Implement `PATCH /todos/{todoId}` handler in `api/src/routes/todos.ts` with
  validation and `200`/`400`/`404`/`500` mapping per `contracts/openapi.yaml`
- [x] T028 [US2] Implement edit page in `web-app/src/pages/TodoEditPage.tsx` (prefilled
  description, save and cancel actions, validation feedback, not-found handling) and register
  `/todos/:id/edit` in `web-app/src/App.tsx`

**Checkpoint**: User Stories 1 and 2 both work independently

---

## Phase 5: User Story 3 - Delete a TODO (Priority: P3)

**Goal**: Users can open the dedicated delete page for a TODO, confirm permanent deletion or
cancel, and see deleted TODOs never reappear after refresh/restart.

**Independent Test**: Create a TODO via API/UI, open `/todos/:id/delete`, verify details and
confirmation controls, cancel keeps it, confirm removes it and returns to list, deleted item stays
absent after refresh/restart, missing TODO shows not-found, and both viewports pass.

### Tests for User Story 3 (write first, ensure they FAIL before implementation)

- [x] T029 [P] [US3] Contract tests for `DELETE /todos/{todoId}` `204` and `404` responses against
  `contracts/openapi.yaml` in `api/tests/contract/todos-delete.test.ts`
- [x] T030 [P] [US3] Integration tests for permanent deletion, persistence after delete, not-found
  deletion, and remaining list integrity in `api/tests/integration/todos-delete.test.ts`
- [x] T031 [P] [US3] Web-app component tests for delete page details, confirm, cancel, and
  not-found handling in `web-app/tests/TodoDeletePage.test.tsx`
- [x] T032 [P] [US3] Playwright E2E tests for delete page navigation, cancel, confirm, persistence
  after reload, direct URL refresh, and missing TODO in `web-app/e2e/todos-delete.spec.ts`
  (mobile and desktop projects)

### Implementation for User Story 3

- [x] T033 [US3] Implement permanent delete operation in `api/src/services/todoService.ts`
  conforming to `[data-model.md](./data-model.md)` `Todo.id` and the lifecycle rules in
  `data-model.md`
- [x] T034 [US3] Implement `DELETE /todos/{todoId}` handler in `api/src/routes/todos.ts` returning
  `204` or `404`/`500` per `contracts/openapi.yaml`
- [x] T035 [US3] Implement delete confirmation page in `web-app/src/pages/TodoDeletePage.tsx`
  (TODO details, explicit confirm and cancel, error/not-found handling) and register
  `/todos/:id/delete` in `web-app/src/App.tsx`

**Checkpoint**: All user stories are independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T036 [P] Add production static serving of `web-app/dist` with SPA fallback for non-API
  routes in `api/src/app.ts` so direct action-page URLs work in production without shadowing
  `/api/v1`
- [x] T037 [P] Polish mobile-first Tailwind styling and accessibility across
  `web-app/src/pages/`, `web-app/src/components/`, and `web-app/src/index.css`: base mobile styles
  with desktop enhancements only, no tablet/other viewport targets, accessible action labels,
  visible loading/error/empty states
- [x] T038 [P] Create CI workflow `.github/workflows/ci.yml` running PostgreSQL service and all
  gates: contract lint, Oxlint, Oxfmt check, strict typecheck, Vitest, Playwright, commitlint
- [x] T039 Run end-to-end validation scenarios from `specs/001-todo-list/quickstart.md` and all
  root quality gates (`contract:lint`, `lint`, `fmt:check`, `typecheck`, `test`, `test:e2e`),
  fixing failures in the relevant workspace files until all pass

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - **US1 (P1)** after Phase 2
  - **US2 (P2)** after Phase 2; depends on US1 create/list API and shared files
    (`todoService.ts`, `routes/todos.ts`, `App.tsx`)
  - **US3 (P3)** after Phase 2; depends on US1 create/list API and shared files; can be built
    without US2
- **Polish (Phase 6)**: Depends on all desired user stories being complete

### Within Each User Story

- Tests MUST be written and FAIL before implementation
- Service operations before route handlers
- Route handlers before page integration where applicable
- Pages and routes registered sequentially in `web-app/src/App.tsx` (same file)
- Story complete and its tests passing before moving to the next priority

### Parallel Opportunities

- Setup: T002, T003, T004 can run in parallel after T001; T005 depends on T001 and T003/T004
  package setup for type generation scripts
- Foundational: T007–T013 touch different files and can run in parallel after T006 (and T005 for
  contract-dependent client)
- US1 tests T014–T017 can run in parallel; US2 tests T022–T025; US3 tests T029–T032
- Different workspaces (API tests vs web-app component tests vs Playwright specs) can be written
  in parallel

---

## Parallel Example: User Story 1

```bash
# Launch all User Story 1 tests together (different files):
Task: "Contract tests for GET/POST/GET-by-id in api/tests/contract/todos-list-create-get.test.ts"
Task: "Integration tests for list/create/get in api/tests/integration/todos-create-list-get.test.ts"
Task: "Component tests in web-app/tests/TodoListPage.test.tsx and TodoViewPage.test.tsx"
Task: "Playwright E2E tests in web-app/e2e/todos-add-view.spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test User Story 1 independently (API contract/integration + web-app
   component + Playwright mobile/desktop)
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo
4. Add User Story 3 → Test independently → Deploy/Demo
5. Complete Polish phase and run `quickstart.md` validation + all quality gates

### Parallel Team Strategy

1. Team completes Setup + Foundational together
2. After Foundational, complete US1 (shared contract/service/routes foundation), then US2 and US3
   can be developed in parallel by different developers (US2 touches edit UI/update service;
   US3 touches delete UI/delete service; coordinate shared `todoService.ts`, `routes/todos.ts`,
   `App.tsx` edits)

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group using Conventional Commits
- Stop at any checkpoint to validate story independently
- Constrained fields are defined canonically in `data-model.md`; implementing tasks cite
  `Todo.id`, `Todo.description`, `Todo.createdAt`, and `Todo.updatedAt` instead of duplicating
  constraints
