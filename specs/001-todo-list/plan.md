# Implementation Plan: TODO List Application

**Branch**: `001-todo-list` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-todo-list/spec.md`

**Note**: This plan follows the Spec Kit `/speckit.plan` workflow and the project constitution
(v2.0.0). The API contract is authored first per Principle I (API-First Contract-Driven
Development) before any implementation work begins.

## Summary

Build a single-list TODO web application in the mandated two-workspace monorepo (`api` and
`web-app`). The API exposes CRUD operations for TODOs with OpenAPI 3.2.1 as the source of truth
and PostgreSQL persistence through Prisma. Each TODO has only three user-facing attributes:
description text, creation date, and updated date (plus an internal technical identifier for
addressing resources). The mobile-first React SPA renders a TODO list with an actions column
(view, edit, delete) and a dedicated client-side routed page for each action, supporting only
mobile and desktop viewports. Automated coverage uses Vitest (unit, integration, contract) and
Playwright (E2E at mobile and desktop viewports).

## Technical Context

**Language/Version**: TypeScript 5.x with `strict: true`; Node.js 24 LTS

**Primary Dependencies**: Vite+ (`vp`, Vite, Oxlint, Oxfmt); React 19; `react-router`; Tailwind
CSS; Express 5; Prisma ORM; Zod; contract tooling (`@redocly/cli` lint and `openapi-typescript`
type generation); Vitest; Supertest; Playwright; commitlint

**Storage**: PostgreSQL 17 accessed exclusively through Prisma ORM with a versioned migration

**Testing**: Vitest for unit, integration, and API contract tests (against a dedicated PostgreSQL
test database); Playwright for E2E journeys at mobile and desktop viewports

**Target Platform**: Node.js API server plus browser SPA; supported viewports are mobile and
desktop only

**Project Type**: Monorepo web application with two workspaces: `api` (Express API) and `web-app`
(React SPA)

**Performance Goals**: CRUD operations complete fast enough that changes are visible immediately
after save (SC-001/SC-002: add, update, or delete in under 15 seconds end to end for a user);
API p95 response time under 200 ms for single-user CRUD under normal local/production load

**Constraints**: Mandated stack from the constitution; exactly two workspaces (`api`, `web-app`);
OpenAPI 3.2.1 contract validated in CI and defined before implementation; TypeScript strict mode
with no unapproved `any`/`@ts-ignore`; mobile-first UI restricted to mobile and desktop viewports
(no tablet or other viewport targets); single shared list without authentication; TODO exposes
only description, createdAt, and updatedAt as user-facing data

**Scale/Scope**: Single shared TODO list for modest personal/team use; 4 SPA views (list, view,
edit, delete) and 5 API operations (list, create, get, update, delete)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. API-First Contract-Driven Development**: PASS — the OpenAPI 3.2.1 contract
  (`contracts/openapi.yaml` at repo root, authored from
  `specs/001-todo-list/contracts/openapi.yaml`) is the first implementation artifact; API, SPA,
  and tests conform to it and contract validation is part of quality gates.
- **II. TypeScript Strict Mode Everywhere**: PASS — both workspaces use TypeScript with
  `"strict": true`; build/CI typecheck fails on errors.
- **III. Mandated Technology Stack**: PASS — monorepo with exactly two workspaces `api` and
  `web-app`; Vite+ (Vite, Oxlint, Oxfmt), React, Tailwind CSS, Node.js/Express, PostgreSQL/Prisma;
  mobile-first viewport support limited to mobile and desktop.
- **IV. Automated Test Coverage (NON-NEGOTIABLE)**: PASS — every FR/AS maps to Vitest unit,
  integration, or contract tests and Playwright E2E tests at mobile and desktop viewports.
- **V. Conventional Commits and Quality Gates**: PASS — commitlint + Conventional Commits, Oxlint,
  Oxfmt, strict typecheck, Vitest, Playwright, and OpenAPI validation gate all changes.

**Post-Phase 1 re-check**: PASS — design artifacts (`research.md`, `data-model.md`,
`contracts/openapi.yaml`, `quickstart.md`) remain within the mandated stack and principles; no
violations or complexity exceptions required.

## Project Structure

### Documentation (this feature)

```text
specs/001-todo-list/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── openapi.yaml     # Phase 1 output; canonical contract lives at repo-root contracts/openapi.yaml
├── checklists/
│   └── requirements.md  # Spec quality checklist
├── spec.md              # Feature specification
└── tasks.md             # Created later by /speckit.tasks (NOT created here)
```

### Source Code (repository root)

```text
contracts/
└── openapi.yaml                 # Canonical shared OpenAPI 3.2.1 contract (source of truth)

api/
├── prisma/
│   ├── schema.prisma            # Todo model (id, description, createdAt, updatedAt)
│   └── migrations/              # Versioned PostgreSQL migrations
├── src/
│   ├── app.ts                   # Express app factory (testable, no listen)
│   ├── server.ts                # HTTP listener entrypoint
│   ├── lib/
│   │   └── prisma.ts            # PrismaClient singleton
│   ├── routes/
│   │   └── todos.ts             # /api/v1/todos route handlers
│   ├── services/
│   │   └── todoService.ts       # Prisma-backed CRUD operations
│   ├── middleware/
│   │   └── errorHandler.ts      # JSON error envelope mapping
│   └── generated/
│       └── openapi.d.ts         # Generated OpenAPI types (not hand-edited)
├── tests/
│   ├── unit/                    # Service/validation tests
│   ├── integration/             # Route tests against test PostgreSQL
│   └── contract/                # OpenAPI schema conformity tests
├── package.json
└── tsconfig.json

web-app/
├── src/
│   ├── main.tsx                 # React entrypoint
│   ├── App.tsx                  # Router shell
│   ├── pages/
│   │   ├── TodoListPage.tsx     # Add form + TODO list with actions column
│   │   ├── TodoViewPage.tsx     # Read-only view page (/todos/:id)
│   │   ├── TodoEditPage.tsx     # Edit page (/todos/:id/edit)
│   │   ├── TodoDeletePage.tsx   # Delete confirmation page (/todos/:id/delete)
│   │   └── NotFoundPage.tsx     # Not-found page with link back to list
│   ├── components/              # Shared UI components (actions, layout, feedback)
│   ├── api/
│   │   └── todos.ts             # Typed API client
│   └── generated/
│       └── openapi.d.ts         # Generated OpenAPI types (not hand-edited)
├── e2e/                         # Playwright specs (mobile + desktop projects)
├── playwright.config.ts
├── tests/                       # Vitest component/unit tests
├── package.json
├── tsconfig.json
└── vite.config.ts               # Vite+ config with /api proxy

package.json                     # Root workspace scripts and gates
pnpm-workspace.yaml              # Workspaces: api, web-app (only)
commitlint.config.*              # Conventional Commits enforcement
```

**Structure Decision**: Two-workspace monorepo (`api`, `web-app`) matching the constitution. The
canonical shared OpenAPI 3.2.1 contract lives at root `contracts/openapi.yaml` and is consumed by
both workspaces for generated types and contract tests. `api` owns Express, Prisma, PostgreSQL
migrations, and API tests; `web-app` owns the React SPA, Tailwind styling, SPA routing, component
tests, and Playwright E2E tests. Root files hold workspace orchestration and commitlint config
only, not application code.

## Complexity Tracking

> No constitution violations or complexity exceptions. All gates pass with the mandated stack
> and the two-workspace structure.
