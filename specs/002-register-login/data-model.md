# Data Model: Basic Register and Login Flow

## Entity: User

Represents a registered account. Stored in PostgreSQL through Prisma.

| Field | Type | Constraints | Notes |
|-------|------|-------------|-------|
| `id` | UUID (`String @id @default(uuid())`) | Primary key, non-null | Returned to clients |
| `email` | `String` | Unique, non-null, normalized lowercase, max 254 chars | Case-insensitive uniqueness via normalization + unique index |
| `passwordHash` | `String` | Non-null | Argon2id encoded hash (includes salt and parameters); never returned by the API |
| `createdAt` | `DateTime` | Non-null, default now | Persistence metadata; not exposed in MVP API |
| `updatedAt` | `DateTime` | Non-null, `@updatedAt` | Persistence metadata; not exposed in MVP API |

### Prisma schema sketch

```prisma
model User {
  id           String   @id @default(uuid())
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

### Validation Rules

- **Email**: required string; trimmed and lowercased; valid email syntax; at most 254 characters.
  Empty or malformed values fail with `VALIDATION_ERROR` (400).
- **Password**: required string; exactly as submitted (not trimmed); length 8–128 characters;
  hashed with Argon2id before storage. Never logged or returned.
- **Uniqueness**: duplicate normalized email fails with `EMAIL_IN_USE` (409). A database unique
  constraint guarantees correctness under concurrent registration (Prisma error P2002 mapped).

### Relationships

- None in this MVP. (Future features may add user-owned resources.)

### Public Representation

The API exposes only `{ id, email }` as the `User` schema. `passwordHash`, timestamps, and any
internal fields are excluded.

## Value Object: Access Token (JWT)

Not persisted server-side; stateless.

| Claim | Meaning |
|-------|---------|
| `sub` | User ID (UUID) |
| `iat` | Issued-at time (seconds) |
| `exp` | Expiry time (seconds); `iat + 86400` (24 h) |

- Algorithm: HS256, signed with `JWT_SECRET` (>= 32 bytes from environment).
- Transport: JSON response body `token`; client sends `Authorization: Bearer <token>`.
- Verification rejects: missing header, wrong scheme, malformed token, invalid signature, wrong
  algorithm, expired token (`exp` in the past), or missing/invalid `sub` → 401 `UNAUTHORIZED`.
- Revocation: none server-side (stateless MVP); sign-out is client-side removal only.

## State Transitions

1. **Anonymous** → `POST /api/auth/register` (valid, unique email) → **Registered + Authenticated**
   (user row created, token returned).
2. **Anonymous** → `POST /api/auth/login` (matching credentials) → **Authenticated** (token returned).
3. **Authenticated** → `GET /api/users/me` (valid token) → profile `{ id, email }`.
4. **Authenticated** → client sign-out or token expiry/invalid → **Anonymous**.
