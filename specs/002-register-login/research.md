# Research: Basic Register and Login Flow

## Decision: Password hashing with Argon2id

**Decision**: Use the `argon2` package with Argon2id (`memoryCost: 19456` KiB, `timeCost: 2`,
`parallelism: 1`, per OWASP Password Storage Cheat Sheet minimums). Password length 8–128
characters in UTF-8.

**Rationale**: Argon2id is the current OWASP-recommended default, has prebuilt binaries for Node 22,
handles passwords longer than bcrypt's 72-byte limit, and ships its own salt generation. The spec
allows up to 128 characters.

**Alternatives considered**:
- `bcrypt` (cost 12): widely used, but silently truncates input at 72 bytes, conflicting with the
  128-character maximum.
- Node `crypto.scrypt`: no dependency, but lower-level API and easier to misconfigure.

## Decision: JWT with `jose` (HS256)

**Decision**: Sign JWTs with HS256 using `jose`, secret from `JWT_SECRET` (minimum 32 bytes,
required at startup), `exp` 24 hours, claims `sub` (user id), `iat`, `exp`. Verify algorithm
explicitly as HS256. No refresh tokens.

**Rationale**: `jose` is actively maintained, ESM-native, strictly typed, and validates algorithm
and expiry safely. HS256 is the standard symmetric choice for a single API service and matches the
spec assumption. A 24 h lifetime keeps the MVP simple while bounding token exposure.

**Alternatives considered**:
- `jsonwebtoken`: popular but requires `@types/jsonwebtoken`, callback-oriented API, and easier
  algorithm-confusion misconfiguration.
- RS256: asymmetric signing adds key management with no benefit for a single API service.
- Refresh tokens: explicitly out of scope for the MVP.

## Decision: Token transport and client storage

**Decision**: Return the token in the JSON response body as `token`. The web app stores it in
`localStorage` and sends `Authorization: Bearer <token>` on API requests. Sign-out removes the
token and redirects to `/login`. A 401 response clears the token and redirects to `/login`.

**Rationale**: Matches the spec's Bearer-token assumption, is stateless, and keeps the MVP
straightforward. React escapes rendered content by default, and no untrusted HTML is rendered.

**Alternatives considered**:
- HttpOnly cookie: stronger XSS resistance but requires CSRF handling and changes the API shape
  away from the spec's Bearer assumption.
- Session storage: loses sign-in across reloads in new tabs; spec requires persistence across
  reloads.

## Decision: Email normalization and uniqueness

**Decision**: Trim leading/trailing whitespace and lowercase emails before validation, storage, and
lookup. Enforce uniqueness with a PostgreSQL unique index on `User.email` and map Prisma unique
violation (P2002) to HTTP 409. Passwords are never trimmed.

**Rationale**: Case-insensitive uniqueness satisfies the spec edge cases and the database
constraint resolves concurrent registration races.

**Alternatives considered**:
- PostgreSQL `citext`: requires an extension migration; normalized storage is simpler and portable.
- Application-only uniqueness check: racy; database constraint is still required.

## Decision: Validation and error envelope

**Decision**: Validate request bodies with `zod` at the route boundary. Return a uniform JSON error
envelope `{ "error": { "code": string, "message": string, "details"?: [...] } }`:
- 400 `VALIDATION_ERROR` for invalid input
- 401 `UNAUTHORIZED` for missing/invalid/expired token
- 401 `INVALID_CREDENTIALS` with the identical message "Invalid email or password" for unknown
  email and wrong password
- 409 `EMAIL_IN_USE` for duplicate registration
- 500 `INTERNAL_ERROR` with no internal detail leaked

**Rationale**: One error shape simplifies UI handling and contract tests; zod schemas mirror the
OpenAPI request schemas and keep strict typing.

**Alternatives considered**:
- Express-validator: less type inference than zod.
- Distinct "email not found" error: violates spec FR-010 (account enumeration).

## Decision: OpenAPI 3.2.1 contract and validation

**Decision**: Author `contracts/openapi.yaml` with OpenAPI 3.2.1. Lint with `@redocly/cli` in CI.
Contract tests assert status codes and response shapes against the contract schemas.

**Rationale**: Required by constitution Principle I. The contract covers `/api/auth/register`,
`/api/auth/login`, and `/api/users/me`, the `bearerAuth` security scheme, and shared error/user
schemas. It is reviewed before implementation.

**Alternatives considered**:
- Code-first contract generation: rejected; constitution requires contract-first review.

## Decision: Password policy and validation details

**Decision**: Email must be a syntactically valid address (max 254 chars). Password must be 8–128
characters with no composition rules (length-only, per NIST SP 800-63B guidance). No password
confirmation field in the API; the UI includes a confirm-password field validated client-side.

**Rationale**: Common modern standard: length over composition rules, fewer frustrating failures,
testable boundaries.

**Alternatives considered**:
- Composition rules (uppercase/symbol/number): rejected as outdated and user-hostile per NIST.
- Very long minimums (12+): spec fixes 8 as the minimum.

## Decision: UI routes and state management

**Decision**: React Router routes: `/register` and `/login` public; `/` (profile) protected,
redirecting unauthenticated users to `/login`. `AuthContext` holds `{ user, token }`, hydrates from
`localStorage`, and verifies the token via `GET /api/users/me` on load. Sign-out clears local state
and storage. Tailwind base styles target mobile; `md:` breakpoints enhance desktop. Only mobile
(e.g., 390×844) and desktop (e.g., 1280×800) Playwright projects are configured.

**Rationale**: Minimal standard SPA auth pattern aligned with spec US1–US3 and constitution
viewport constraints.

**Alternatives considered**:
- Redux/Zustand: unnecessary state library for one auth slice.
- Server-rendered pages: not compatible with mandated React SPA architecture.

## Decision: Testing and tooling layout

**Decision**: npm workspaces at root (`api`, `web-app`). Vitest for API unit/integration/contract
tests (Supertest against the Express app with a dedicated test database) and web-app unit tests.
Playwright at root `e2e/` with mobile and desktop projects and a `webServer` that starts API and
web-app. Root CI script runs Oxlint, Oxfmt check, `tsc --noEmit`, OpenAPI lint, Vitest, Playwright,
and commitlint.

**Rationale**: Uses only mandated tools, keeps config centralised, and makes gates reproducible
locally and in CI.

**Alternatives considered**:
- Additional `shared` workspace for types: constitution allows exactly two workspaces; types are
  derived locally in `web-app` from the contract/client code instead.
