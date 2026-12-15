# Implementation Plan: Basic Register and Login Flow

**Branch**: `002-register-login` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-register-login/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command; its definition describes the execution workflow.

## Summary

Add a minimal, standards-based email/password authentication flow to the mandated monorepo:
registration, login, a protected profile endpoint, and client-side sign-out. The API is built with
Express, Prisma, and PostgreSQL; passwords are hashed with Argon2id; sessions use short-lived HS256
JWT access tokens (24 h). The mobile-first React/Tailwind web app provides registration, login,
and profile screens with route protection. Every endpoint is defined in an OpenAPI 3.2.1 contract
before implementation and covered by Vitest and Playwright tests.

## Technical Context

**Language/Version**: TypeScript 5.x (strict) on Node.js 22 LTS

**Primary Dependencies**:
- `api`: Express, Prisma Client, `argon2`, `jose`, `zod`, `cors`, `dotenv`
- `web-app`: React, React Router, Tailwind CSS, Vite+ (Vite, Oxlint, Oxfmt)
- Shared tooling: Vitest, Supertest, Playwright, `@redocly/cli` (OpenAPI lint), commitlint

**Storage**: PostgreSQL via Prisma migrations (single `User` table)

**Testing**: Vitest (unit + API integration/contract tests), Playwright (E2E at mobile and desktop
viewports), OpenAPI lint/contract checks

**Target Platform**: Web (mobile-first SPA served from `web-app`, Node.js API server)

**Project Type**: Monorepo web application (`api` + `web-app` workspaces)

**Performance Goals**: Auth responses under 1 s locally (SC-006); login/registration complete in
well under a minute for a user

**Constraints**: Exactly two workspaces (`api`, `web-app`); strict TypeScript; OpenAPI 3.2.1
contract reviewed before handlers; mobile and desktop viewports only; JWT expiry 24 h; no
email verification, password reset, refresh tokens, OAuth, MFA, or rate limiting

**Scale/Scope**: MVP — 3 endpoints, 3 screens (register, login, profile), small user volume

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. API-First Contract-Driven Development**: PASS — `contracts/openapi.yaml` (OpenAPI 3.2.1)
  defines register, login, and profile endpoints, schemas, and errors; it is reviewed before any
  handler or UI code and both workspaces must conform to it.
- **II. TypeScript Strict Mode Everywhere**: PASS — `strict: true` in root and both workspaces;
  no `any` planned; `jose`/`zod` provide typed boundaries.
- **III. Mandated Technology Stack**: PASS — monorepo with exactly `api` and `web-app`; Express +
  Prisma + PostgreSQL; React + Tailwind + Vite+; mobile-first with mobile and desktop viewports.
- **IV. Automated Test Coverage (NON-NEGOTIABLE)**: PASS — Vitest unit/integration/contract tests
  for all FRs and acceptance scenarios; Playwright E2E for registration, login, protected profile,
  sign-out on mobile and desktop.
- **V. Conventional Commits and Quality Gates**: PASS — commitlint hook; CI gates Oxlint, Oxfmt,
  TypeScript, Vitest, Playwright, and OpenAPI validation.

No violations; Complexity Tracking is not needed.

**Post-Design Re-check**: All principles remain satisfied. The only added dependency beyond the
minimum is Argon2id hashing and JWT signing, both standard and required by the spec/constitution;
no extra workspace, framework, ORM, or linter is introduced.

## Project Structure

### Documentation (this feature)

```text
specs/002-register-login/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/
│   └── openapi.yaml     # Phase 1 output — authoritative OpenAPI 3.2.1 contract
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created here)
```

### Source Code (repository root)

```text
package.json                 # npm workspaces ["api", "web-app"], shared scripts, commitlint
commitlint.config.cjs
api/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app.ts               # Express app composition (no listen, for tests)
│   ├── server.ts            # HTTP listener
│   ├── config/env.ts        # Validated environment config
│   ├── lib/
│   │   ├── password.ts      # Argon2id hash/verify
│   │   └── jwt.ts           # jose HS256 sign/verify
│   ├── middleware/
│   │   ├── authenticate.ts  # Bearer token verification
│   │   └── error-handler.ts # Uniform error envelope
│   ├── schemas/auth.ts      # zod request schemas
│   ├── routes/
│   │   ├── auth.ts          # POST /api/auth/register, POST /api/auth/login
│   │   └── users.ts         # GET /api/users/me
│   └── services/auth.ts     # Registration/login use cases
└── tests/
    ├── unit/                # password, jwt, validation
    ├── integration/         # routes + Postgres via Prisma
    └── contract/            # responses validated against OpenAPI schema

web-app/
├── src/
│   ├── main.tsx
│   ├── App.tsx              # Routes
│   ├── lib/
│   │   ├── api.ts           # Typed API client (Bearer header)
│   │   └── token.ts         # localStorage token persistence
│   ├── context/AuthContext.tsx
│   ├── components/
│   │   ├── ProtectedRoute.tsx
│   │   └── Layout.tsx
│   ├── pages/
│   │   ├── RegisterPage.tsx
│   │   ├── LoginPage.tsx
│   │   └── ProfilePage.tsx
│   └── index.css            # Tailwind entry, mobile-first styles
└── tests/
    └── unit/                # token storage, auth context, form validation

e2e/
├── auth.spec.ts             # Playwright journeys
└── playwright.config.ts     # mobile + desktop projects
```

**Structure Decision**: Use the constitution-mandated two-workspace monorepo at the repository
root (`api`, `web-app`), omitting any extra shared workspace. The OpenAPI contract lives in the
feature's `contracts/openapi.yaml` and is referenced by both workspaces' contract/type checks.
E2E tests sit at the root `e2e/` directory because they exercise the combined client and server.

## Complexity Tracking

No constitution violations.
