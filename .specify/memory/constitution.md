<!--
SYNC IMPACT REPORT
==================
Version change: 2.0.0 → 2.1.0
Rationale: MINOR bump — adds a new binding principle (VI. Paginated List Responses) governing
API collection endpoints and their OpenAPI contracts.

Modified principles:
- I. API-First Contract-Driven Development (unchanged)
- II. TypeScript Strict Mode Everywhere (unchanged)
- III. Mandated Technology Stack (unchanged)
- IV. Automated Test Coverage (NON-NEGOTIABLE) (unchanged)
- V. Conventional Commits and Quality Gates (unchanged)
- VI. Paginated List Responses (added)

Added sections:
- None

Removed sections:
- None

Follow-up TODOs:
- None
-->

# Spec Kit Sample 01 Constitution

## Core Principles

### I. API-First Contract-Driven Development

Every feature MUST start with a machine-readable API contract written in OpenAPI 3.2.1 and stored
in version control. The contract MUST be reviewed and approved before any server handler, client
code, or feature test is implemented. All backend and frontend behavior MUST conform to the
contract; any behavioral change MUST update the contract first. Contracts MUST be validated by
automated schema/lint checks and contract tests in CI. No feature is complete while its
implementation diverges from its contract.

Rationale: the API contract is the single source of truth that lets backend, frontend, and test
work proceed independently and verifiably against the same specification.

### II. TypeScript Strict Mode Everywhere

All application code (server, client, shared modules, and test suites) MUST be written in
TypeScript and MUST compile with `"strict": true`. Type errors MUST be resolved rather than
suppressed; `any`, `@ts-ignore`, and `@ts-expect-error` MUST NOT be introduced without an inline
justification comment and reviewer approval. Build and CI MUST fail on type errors.

Rationale: strict typing catches contract and data-shape defects at compile time and keeps
frontend and backend aligned with the OpenAPI schema.

### III. Mandated Technology Stack

The project MUST be a monorepo with exactly two workspaces: `api` (Node.js API server) and
`web-app` (mobile-first React single-page application). `web-app` MUST support only mobile and
desktop viewports; no other viewports are supported. The project MUST use Vite+ (Vite, Oxlint,
Oxfmt) as its build, lint, and format toolchain; React with Tailwind CSS for the user interface;
Node.js with Express for the API server; and PostgreSQL accessed through the Prisma ORM. Shared
data models and schema changes MUST be managed through Prisma migrations committed to version
control. Introducing an alternative framework, ORM, linter/formatter, or additional workspace MUST
NOT occur without amending this constitution.

Rationale: a single mandated stack avoids fragmentation, keeps tooling consistent across
contributors, and makes CI and onboarding predictable.

### IV. Automated Test Coverage (NON-NEGOTIABLE)

Every spec requirement and acceptance scenario MUST be covered by an automated test. Vitest MUST
be used for unit and integration tests, and Playwright MUST be used for end-to-end tests of
critical user journeys. Tests MUST verify behavior against the OpenAPI contract, and a task MUST
NOT be marked complete until its relevant tests pass.

Rationale: contract-aligned automated tests are the evidence that implemented software satisfies
each specification and that regressions are caught before release.

### V. Conventional Commits and Quality Gates

All commits MUST follow Conventional Commits and MUST pass commitlint. Before merge, the pipeline
MUST pass Oxlint, Oxfmt format checks, TypeScript strict type checking, Vitest tests, Playwright
E2E tests, and OpenAPI contract validation. A failing gate MUST block the change; bypassing a gate
REQUIRES a documented exception approved during review.

Rationale: enforceable automated gates and a consistent commit history keep the main branch
releasable and traceable.

### VI. Paginated List Responses

Every API endpoint that returns a list or collection of resources MUST paginate its response and
MUST NEVER return an unbounded, infinitely long list of elements. All list endpoints MUST use the
standard offset pagination convention in their OpenAPI 3.2.1 contract:

- Request query parameters MUST accept `limit` (maximum number of items to return) and `offset`
  (number of items to skip from the start of the ordered collection), both non-negative integers.
- Each list endpoint MUST declare a default `limit` and a maximum allowed `limit` in the contract;
  the server MUST apply the default when `limit` is omitted and MUST reject any `limit` above the
  declared maximum with a `400` validation error.
- List responses MUST use a pagination envelope containing the ordered `items` array plus integer
  `total` (total matching items), `limit` (effective limit applied), and `offset` (effective offset
  applied) metadata, defined as a reusable schema shared across list endpoints.
- Out-of-range `offset` values MUST return an empty `items` array with accurate pagination
  metadata, never an error or unbounded result set.
- Frontend clients and tests MUST treat list responses as paged data and MUST NOT assume a single
  response contains all matching elements.

Rationale: mandatory offset pagination keeps list responses bounded, prevents memory and latency
blowups as data grows, and gives API producers and consumers one predictable, OpenAPI-described
pagination contract.

## Technology Stack & Platform Constraints

- Repository Structure: single monorepo with exactly two workspaces, `api` and `web-app`.
  - `api`: Node.js API server (Express, Prisma, PostgreSQL) implementing the OpenAPI contract.
  - `web-app`: mobile-first React single-page application (Vite+, Tailwind CSS) consuming the
    OpenAPI contract.
- Workspace Boundaries: workspace-specific code MUST stay inside its workspace; both workspaces
  MUST conform to the same shared, version-controlled OpenAPI 3.2.1 contract.
- Language: TypeScript with strict mode enabled in every package and workspace.
- Frontend: React styled with Tailwind CSS, built and served via Vite+.
- Frontend Viewport Support: `web-app` MUST be designed mobile-first, with base styles authored
  for mobile and progressively enhanced for desktop. The ONLY supported viewports are mobile and
  desktop; tablet and any other intermediate or alternate viewports are out of scope and MUST NOT
  be treated as supported design or test targets. Automated UI tests MUST cover mobile and
  desktop viewports.
- Backend: Node.js with Express.
- Database: PostgreSQL, accessed exclusively through the Prisma ORM with versioned migrations.
- API Contract: OpenAPI 3.2.1 documents kept in version control and validated in CI.
- Pagination: all list endpoints MUST follow Principle VI (`limit`/`offset` query parameters and
  the `items`/`total`/`limit`/`offset` response envelope).
- Tooling: Vite+ (Vite, Oxlint, Oxfmt), Vitest, Playwright, commitlint.
- Version control hooks and CI MUST enforce commitlint and all quality gates listed in
  Section "Development Workflow & Quality Gates".

## Development Workflow & Quality Gates

1. Specify: author or update the spec before implementation.
2. Contract: define or update the OpenAPI 3.2.1 contract for every affected endpoint, schema, and
   error response; list endpoints MUST declare `limit`/`offset` parameters and the pagination
   response envelope; review and approve it before code changes.
3. Implement and Test: write Vitest unit/integration tests and Playwright E2E tests alongside the
   server (`api`: Express + Prisma) and client (`web-app`: React + Tailwind CSS) changes. UI tests
   MUST cover the mobile and desktop viewports. List endpoints MUST be tested for default,
   custom, maximum, and out-of-range pagination behavior.
4. Verify: run Oxlint, Oxfmt, TypeScript type checking, Vitest, Playwright, and contract validation;
   all MUST pass before review approval.
5. Commit: use Conventional Commits; commitlint MUST pass on every commit.

Reviews MUST reject changes that lack a corresponding contract update, lack required tests, or
violate the mandated stack.

## Governance

This constitution supersedes conflicting team practices and ad hoc conventions. Amendments MUST be
documented, reviewed, and approved by project maintainers before taking effect.

Versioning policy follows semantic versioning: MAJOR for backward-incompatible governance or
principle removals/redefinitions, MINOR for new principles or materially expanded guidance, and
PATCH for clarifications and non-semantic refinements.

Every pull request and review MUST verify compliance with these principles. Deviations MUST be
explicitly justified in the review record or resolved before merge. Principle names and rules
remain binding until formally amended under this procedure.

**Version**: 2.1.0 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-15
