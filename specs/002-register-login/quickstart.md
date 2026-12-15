# Quickstart: Validate the Basic Register and Login Flow

Prerequisites: Node.js 22+, npm, PostgreSQL 16+ (local or Docker), and the repository's two
workspaces (`api`, `web-app`) installed with `npm install`. The authoritative API shape is in
[contracts/openapi.yaml](./contracts/openapi.yaml); storage details are in
[data-model.md](./data-model.md).

## 1. Environment and database

Create `api/.env` (values are examples):

```dotenv
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/spec_kit_auth?schema=public"
JWT_SECRET="replace-with-at-least-32-random-bytes-from-openssl-rand-base64-48"
PORT=3000
CORS_ORIGIN="http://localhost:5173"
```

Then, from the repository root:

```bash
npm run db:migrate --workspace api
```

Expected: the `User` table migration applies successfully.

## 2. Start the apps

```bash
npm run dev --workspace api
npm run dev --workspace web-app
```

Expected: API listens on `http://localhost:3000`, web app on `http://localhost:5173`.

## 3. Manual API smoke checks

```bash
# Register — expect 201 with token + user (email lowercased)
curl -i -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"User@Example.com","password":"correct-horse-battery"}'

# Duplicate registration — expect 409 EMAIL_IN_USE
curl -i -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"another-password"}'

# Invalid registration — expect 400 VALIDATION_ERROR
curl -i -X POST http://localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"not-an-email","password":"short"}'

# Login — expect 200 with token + user
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"correct-horse-battery"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0,"utf8")).token')

# Wrong password and unknown email — both expect identical 401 INVALID_CREDENTIALS
curl -i -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","password":"wrong-password"}'
curl -i -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"nobody@example.com","password":"wrong-password"}'

# Protected profile — expect 200 with user { id, email }
curl -i http://localhost:3000/api/users/me -H "Authorization: Bearer $TOKEN"

# Missing/tampered token — expect 401 UNAUTHORIZED
curl -i http://localhost:3000/api/users/me
curl -i http://localhost:3000/api/users/me -H "Authorization: Bearer ${TOKEN}x"
```

Verify the database row contains an Argon2id hash (starts with `$argon2id$`), never the plain
password.

## 4. UI smoke checks

1. Open `http://localhost:5173/` unauthenticated → redirected to `/login`.
2. Go to `/register`, create an account → signed in and shown the profile (email visible).
3. Reload → still signed in (token persisted).
4. Sign out → returned to `/login`; visiting `/` redirects to `/login`.
5. Sign in with the same credentials → profile shown.
6. Try mismatched passwords client-side and invalid/duplicate email server-side → clear messages.
7. Repeat steps 2–5 at a mobile viewport and a desktop viewport.

## 5. Automated verification

```bash
npm run contract:lint      # OpenAPI 3.2.1 validation/lint
npm run lint               # Oxlint
npm run format:check       # Oxfmt
npm run typecheck          # tsc --noEmit (strict) across workspaces
npm run test               # Vitest unit, integration, contract tests
npm run test:e2e           # Playwright, mobile + desktop projects
```

Expected: all commands exit 0. E2E covers register, login, protected route, sign-out, validation
messages, and the generic invalid-credentials message on mobile and desktop viewports.
