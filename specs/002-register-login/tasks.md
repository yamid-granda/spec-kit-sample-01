---

description: "Task list for Basic Register and Login Flow"
---

# Tasks: Basic Register and Login Flow

**Input**: Design documents from `/specs/002-register-login/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/openapi.yaml, quickstart.md

**Tests**: Required — spec SC-005 and constitution Principle IV mandate automated coverage for every
requirement and acceptance scenario, including Playwright mobile and desktop viewports.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing
of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

- **Monorepo root**: `package.json`, `commitlint.config.cjs`, `.github/workflows/`
- **API workspace**: `api/src/`, `api/prisma/`, `api/tests/`
- **Web app workspace**: `web-app/src/`, `web-app/tests/`
- **E2E**: `e2e/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure for the mandated two-workspace monorepo

- [ ] T001 Create root npm workspaces `package.json` (`["api", "web-app"]`) with scripts `dev`, `build`, `lint`, `format:check`, `typecheck`, `test`, `test:e2e`, `contract:lint`, and root `.gitignore` covering `node_modules`, `dist`, `.env`, Playwright artifacts
- [ ] T002 [P] Initialize `api` workspace in `api/package.json` (Express, Prisma, `@prisma/client`, `argon2`, `jose`, `zod`, `cors`, `dotenv`; dev: TypeScript, tsx, Vitest, Supertest, `@types/*`), `api/tsconfig.json` with `"strict": true`, `api/vitest.config.ts`, and `api/.env.example`
- [ ] T003 [P] Initialize `web-app` workspace in `web-app/package.json` (React, React DOM, React Router, Tailwind CSS, Vite+ toolchain; dev: TypeScript, Vitest, Playwright) with `web-app/tsconfig.json` `"strict": true`, Vite+ config, Tailwind entry `web-app/src/index.css`, and `web-app/index.html`
- [ ] T004 [P] Configure Oxlint and Oxfmt at repo root (`oxlint.json`, `.oxfmtrc.json`) and commitlint (`commitlint.config.cjs` with conventional types/scopes per lu-commit) plus `.husky/commit-msg` hook, per constitution Principle V
- [ ] T005 [P] Create `e2e/playwright.config.ts` with only two projects — mobile (390×844) and desktop (1280×800) — and a `webServer` that starts API and web-app
- [ ] T006 [P] Create `.github/workflows/ci.yml` running OpenAPI lint (`@redocly/cli lint specs/002-register-login/contracts/openapi.yaml`), Oxlint, Oxfmt check, `tsc --noEmit`, Vitest, Playwright, and commitlint, per constitution Principle V

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T007 Implement validated environment config in `api/src/config/env.ts` requiring `DATABASE_URL`, `JWT_SECRET` (minimum 32 bytes, fail fast at startup), optional `PORT`, `CORS_ORIGIN`, and `TOKEN_TTL_SECONDS` (default 86400); add `api/tests/unit/env.test.ts`
- [ ] T008 [P] Create Prisma schema `api/prisma/schema.prisma` with the `User` model per `data-model.md` (`User.id` UUID primary key, `User.email` unique non-null, `User.passwordHash` non-null, `User.createdAt` default now, `User.updatedAt` `@updatedAt`) and create the initial PostgreSQL migration under `api/prisma/migrations/`
- [ ] T009 [P] Implement Argon2id hash/verify helper in `api/src/lib/password.ts` per research (memoryCost 19456 KiB, timeCost 2, parallelism 1) with unit tests in `api/tests/unit/password.test.ts` proving hashes differ per call, verify succeeds for correct password, and fails for wrong password
- [ ] T010 [P] Implement JWT sign/verify helper in `api/src/lib/jwt.ts` using `jose` HS256 with claims `sub`, `iat`, `exp` per `data-model.md` Value Object Access Token (24 h default), explicitly allowing only HS256 and rejecting expired/tampered tokens; add unit tests in `api/tests/unit/jwt.test.ts`
- [ ] T011 [P] Implement zod request schemas in `api/src/schemas/auth.ts` for `RegisterRequest` and `LoginRequest` per `contracts/openapi.yaml`, enforcing `data-model.md` `User.email` constraints (trim, lowercase, valid format, max 254) and password 8–128 for registration (password never trimmed), with unit tests in `api/tests/unit/schemas.test.ts`
- [ ] T012 [P] Implement uniform error envelope and error handler in `api/src/middleware/error-handler.ts` (`VALIDATION_ERROR` 400, `INVALID_CREDENTIALS` 401, `UNAUTHORIZED` 401, `EMAIL_IN_USE` 409, `INTERNAL_ERROR` 500 with no internal details), mapping Prisma P2002 to `EMAIL_IN_USE`
- [ ] T013 [P] Implement Bearer authentication middleware in `api/src/middleware/authenticate.ts` that extracts `Authorization: Bearer <token>`, verifies with `api/src/lib/jwt.ts`, loads the user by `id`, attaches the user to the request, and returns 401 `UNAUTHORIZED` for missing/malformed/expired/tampered tokens or unknown users
- [ ] T014 [P] Implement `GET /api/users/me` route in `api/src/routes/users.ts` returning `{ user: { id, email } }` per `contracts/openapi.yaml` behind `api/src/middleware/authenticate.ts`
- [ ] T015 Implement Express app composition in `api/src/app.ts` (JSON body parser with malformed-body handling, CORS using `CORS_ORIGIN`, mount auth and users routers, JSON 404, error handler) and listener in `api/src/server.ts`
- [ ] T016 [P] Create API test database helper in `api/tests/helpers/db.ts` (test `DATABASE_URL`, migrate/truncate between tests, disconnect Prisma) and register setup in `api/vitest.config.ts`
- [ ] T017 [P] Implement token storage and typed API client in `web-app/src/lib/token.ts` and `web-app/src/lib/api.ts` (store/read/clear token in `localStorage`, attach `Authorization: Bearer`, parse error envelope, notify on 401) with unit tests in `web-app/tests/unit/token.test.ts`
- [ ] T018 [P] Create SPA shell in `web-app/src/main.tsx`, `web-app/src/App.tsx` (React Router with placeholder routes `/register`, `/login`, `/`), and mobile-first layout `web-app/src/components/Layout.tsx`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Register a New Account (Priority: P1) 🎯 MVP

**Goal**: A visitor registers with email and password, gets a persisted account with a hashed password, and is signed in with a JWT.

**Independent Test**: Submit a new email and valid password on `/register`; confirm the account is created, the response/UI is signed in, duplicate emails are rejected, invalid input is rejected, and the stored password is an Argon2id hash.

### Tests for User Story 1 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T019 [P] [US1] Contract test for `POST /api/auth/register` in `api/tests/contract/register.test.ts` validating 201 `AuthResponse`, 400 `ValidationErrorResponse`, and 409 `ErrorResponse` (`EMAIL_IN_USE`) against `specs/002-register-login/contracts/openapi.yaml`
- [ ] T020 [P] [US1] Integration tests for registration in `api/tests/integration/register.test.ts`: success returns 201 with verifiable JWT and `{ id, email }`; email normalization/case-insensitive duplicate returns 409; invalid email, password <8, password >128 return 400; stored `passwordHash` starts with `$argon2id$` and never equals plaintext; concurrent duplicate registrations yield one 201 and one 409
- [ ] T021 [P] [US1] Web unit tests for `AuthContext` registration state and register form validation messages in `web-app/tests/unit/register.test.tsx`
- [ ] T022 [P] [US1] Playwright E2E registration tests in `e2e/register.spec.ts` (runs on mobile and desktop): successful registration signs user in and shows profile email; invalid email/short password shows validation message; duplicate email shows error

### Implementation for User Story 1

- [ ] T023 [US1] Implement registration service in `api/src/services/auth.ts`: normalize email per `data-model.md` `User.email`, create `User` citing `data-model.md` `User.id`, `User.email`, `User.passwordHash`, `User.createdAt`, `User.updatedAt`, hash password with `api/src/lib/password.ts`, map duplicate to `EMAIL_IN_USE`, issue JWT with `api/src/lib/jwt.ts`, return `{ token, user: { id, email } }`
- [ ] T024 [US1] Implement `POST /api/auth/register` handler in `api/src/routes/auth.ts` using `api/src/schemas/auth.ts` and `api/src/services/auth.ts`, and mount it in `api/src/app.ts`
- [ ] T025 [P] [US1] Implement `AuthContext` in `web-app/src/context/AuthContext.tsx` exposing `{ user, token, register, login, logout, isLoading }`, hydrating from `localStorage` and validating stored token via `GET /api/users/me`
- [ ] T026 [US1] Implement `web-app/src/pages/RegisterPage.tsx` with email, password, and confirm-password fields, client-side validation matching `api/src/schemas/auth.ts`, submit to `POST /api/auth/register` via `AuthContext`, display server error messages, and wire `/register` in `web-app/src/App.tsx`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Login with Email and Password (Priority: P1)

**Goal**: A registered user signs in with email and password, receives a JWT, and stays signed in across reloads until the token expires or they sign out.

**Independent Test**: Register an account, sign out/clear storage, sign in on `/login` with valid credentials and confirm a JWT is issued and the profile is shown; confirm wrong password and unknown email return the same generic error.

### Tests for User Story 2 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T027 [P] [US2] Contract test for `POST /api/auth/login` in `api/tests/contract/login.test.ts` validating 200 `AuthResponse`, 400 `ValidationErrorResponse`, and 401 `ErrorResponse` (`INVALID_CREDENTIALS`) against `contracts/openapi.yaml`
- [ ] T028 [P] [US2] Integration tests for login in `api/tests/integration/login.test.ts`: valid credentials return 200 with verifiable JWT and `{ id, email }`; wrong password and unknown email both return 401 with identical `code` and `message`; email lookup is case-insensitive; missing/malformed fields return 400
- [ ] T029 [P] [US2] Web unit tests for login form validation and error display in `web-app/tests/unit/login.test.tsx`
- [ ] T030 [P] [US2] Playwright E2E login tests in `e2e/login.spec.ts` (mobile and desktop): login with valid credentials shows profile; wrong password and unknown email show the same generic error; reloaded page keeps the signed-in user

### Implementation for User Story 2

- [ ] T031 [US2] Extend `api/src/services/auth.ts` with login: normalize email per `data-model.md` `User.email`, look up user by `User.email`, verify password against `User.passwordHash` with `api/src/lib/password.ts`, return 401 `INVALID_CREDENTIALS` with identical message for unknown email or wrong password, issue JWT with `sub` = `User.id`
- [ ] T032 [US2] Implement `POST /api/auth/login` handler in `api/src/routes/auth.ts` using `api/src/schemas/auth.ts` and `api/src/services/auth.ts`
- [ ] T033 [US2] Add `login` method to `web-app/src/context/AuthContext.tsx` that calls `POST /api/auth/login`, persists token and user, and exposes errors to the form
- [ ] T034 [US2] Implement `web-app/src/pages/LoginPage.tsx` with email/password form, submit to `login`, display generic credentials error and validation messages, link to `/register`, and wire `/login` in `web-app/src/App.tsx` with redirect to `/` on success

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 3 - Access a Protected Area and Sign Out (Priority: P2)

**Goal**: Signed-in users can view their protected profile, unauthenticated/invalid tokens are rejected, and users can sign out to end their local session.

**Independent Test**: Visit `/` without a token → redirected to `/login`; with a valid token → profile `{ id, email }` visible; after sign-out → token removed and `/` redirects to `/login`.

### Tests for User Story 3 ⚠️

> **NOTE: Write these tests FIRST, ensure they FAIL before implementation**

- [ ] T035 [P] [US3] Contract test for `GET /api/users/me` in `api/tests/contract/me.test.ts` validating 200 `UserResponse` and 401 `ErrorResponse` (`UNAUTHORIZED`) against `contracts/openapi.yaml`
- [ ] T036 [P] [US3] Integration tests for `GET /api/users/me` in `api/tests/integration/me.test.ts`: valid token returns `{ user: { id, email } }` without `passwordHash`; missing header, non-Bearer scheme, malformed token, tampered signature, expired token, and wrong-algorithm token return 401
- [ ] T037 [P] [US3] Web unit tests for `ProtectedRoute` redirect behavior and logout clearing auth state in `web-app/tests/unit/protected-route.test.tsx`
- [ ] T038 [P] [US3] Playwright E2E protected-route and sign-out tests in `e2e/protected-route.spec.ts` (mobile and desktop): unauthenticated `/` redirects to `/login`; signed-in profile shows email; sign-out returns to `/login`, clears stored token, and blocks `/`; an invalid/expired stored token redirects to `/login`

### Implementation for User Story 3

- [ ] T039 [US3] Implement sign-out and global 401 handling in `web-app/src/context/AuthContext.tsx` and `web-app/src/lib/api.ts`: remove token from `localStorage`, clear user state, and redirect to `/login` on sign-out or 401
- [ ] T040 [US3] Implement `web-app/src/components/ProtectedRoute.tsx` (redirect unauthenticated users to `/login`, show loading state while hydrating) and `web-app/src/pages/ProfilePage.tsx` (display user email and sign-out control), and wire `/` as protected and `/login`/`/register` as public in `web-app/src/App.tsx`

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories and final verification

- [ ] T041 [P] Add root `README.md` with setup, environment, run, and test instructions consistent with `quickstart.md`
- [ ] T042 Run all quality gates (`npm run contract:lint`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test`, `npm run test:e2e`) and fix any failures
- [ ] T043 [P] Security review pass across `api/src/` and `web-app/src/`: confirm no plaintext password/token logging, `forbidden` fields never returned, JWT secret required, generic login errors preserved, and secrets not committed
- [ ] T044 [P] Execute the manual validation scenarios in `specs/002-register-login/quickstart.md` and record any deviations

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel (if staffed)
  - Or sequentially in priority order (US1 → US2 → US3)
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after Foundational (Phase 2) - Integrates with US1's `AuthContext`/service files (`AuthContext.tsx`, `services/auth.ts`, `routes/auth.ts`) but is independently testable once a user exists
- **User Story 3 (P2)**: Can start after Foundational (Phase 2) - Uses the foundational `/api/users/me` endpoint and US1/US2 auth state; UI protection and sign-out are independently testable

### Within Each User Story

- Tests (included) MUST be written and FAIL before implementation
- Models/schema before services
- Services before endpoints
- Core implementation before integration
- Story complete before moving to next priority

### Parallel Opportunities

- T002, T003, T004, T005, T006 can run in parallel during Setup
- T008–T014, T016–T018 can run in parallel during Foundational (T015 depends on T012–T014; T007 before endpoint wiring)
- All test tasks in each story (T019–T022, T027–T030, T035–T038) can be written in parallel
- T025 can be built in parallel with T023/T024
- T041, T043, T044 can run in parallel during Polish

---

## Parallel Example: User Story 1

```bash
# Launch all tests for User Story 1 together:
Task: "Contract test for POST /api/auth/register in api/tests/contract/register.test.ts"
Task: "Integration tests for registration in api/tests/integration/register.test.ts"
Task: "Web unit tests for AuthContext/register form in web-app/tests/unit/register.test.tsx"
Task: "Playwright E2E registration tests in e2e/register.spec.ts"

# Launch parallel implementation files:
Task: "Implement registration service in api/src/services/auth.ts"
Task: "Implement AuthContext in web-app/src/context/AuthContext.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (CRITICAL - blocks all stories)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: Test registration independently via `quickstart.md` and automated tests
5. Deploy/demo if ready

### Incremental Delivery

1. Complete Setup + Foundational → Foundation ready
2. Add User Story 1 → Test independently → Deploy/Demo (MVP!)
3. Add User Story 2 → Test independently → Deploy/Demo (full register + login)
4. Add User Story 3 → Test independently → Deploy/Demo
5. Polish and run all constitution quality gates

### Parallel Team Strategy

With multiple developers:

1. Team completes Setup + Foundational together
2. Once Foundational is done:
   - Developer A: User Story 1
   - Developer B: User Story 2 (coordinate shared `auth.ts` / `AuthContext.tsx`)
   - Developer C: User Story 3 (UI + tests; `/api/users/me` already foundational)
3. Stories complete and integrate independently

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps task to specific user story for traceability
- Each user story is independently completable and testable
- Verify tests fail before implementing
- Commit after each task or logical group with Conventional Commits passing commitlint
- Stop at any checkpoint to validate story independently
- Avoid: vague tasks, same file conflicts, cross-story dependencies that break independence
