# Phase 1 Data Model: TODO List Application

**Feature**: `specs/001-todo-list` | **Date**: 2026-12-15

## Entity: Todo

Represents a single TODO item persisted in PostgreSQL via Prisma.

| Field | Type (persistence) | API/JSON type | Rules |
|-------|--------------------|---------------|-------|
| `id` | UUID primary key (internal technical identifier) | string (uuid) | Generated on create; immutable; used only for addressing API resources and SPA URLs; not a user-facing TODO attribute |
| `description` | text | string | Required; trimmed of leading/trailing whitespace before storing; must contain at least one non-whitespace character; Unicode/special characters preserved; no maximum length |
| `createdAt` | timestamptz | string (date-time, UTC ISO-8601) | Set automatically on creation; immutable thereafter |
| `updatedAt` | timestamptz | string (date-time, UTC ISO-8601) | Set automatically on creation; refreshed on every successful update, including unchanged description saves |

### User-facing attributes

Per FR-013, the only user-facing data attributes are `description`, `createdAt`, and
`updatedAt`. `id` is an internal resource identifier required for update/delete targeting and
dedicated SPA page URLs; it is not displayed as a TODO data field.

### Relationships

None. Single shared list; no users, ownership, or related entities.

## Validation rules

- `description` is required on create and update.
- Trim leading/trailing whitespace; reject empty or whitespace-only input with `400`
  `VALIDATION_ERROR` and a field error for `description`.
- Description has no specified maximum length and must preserve internal whitespace, Unicode, and
  special characters.
- Update changes only `description`; `id` and `createdAt` must not change.
- Ordering: newest-created first (`createdAt` descending; tie-break consistently, e.g. `id`).

## Lifecycle / state transitions

```text
(none) --create(description)--> Todo { description, createdAt, updatedAt }
Todo   --update(description)--> Todo { new description, same createdAt, refreshed updatedAt }
Todo   --delete()------------> (none)  [hard delete; absent after refresh/restart]
```

- **Create**: validate and trim description, set `createdAt` and `updatedAt`, persist, return
  created record.
- **Update**: find by `id`; if absent return not-found; validate/trim description; update
  `description` and `updatedAt`; persist and return record.
- **Delete**: find by `id`; if absent return not-found; hard-delete; return no content.
- **Read**: list returns all records newest-created first; get-by-id returns record or not-found.

## Persistence mapping

- Prisma model `Todo` mapped to PostgreSQL table via one versioned migration.
- `id`: `String @id @default(uuid()) @db.Uuid`
- `description`: `String @db.Text`
- `createdAt`: `DateTime @default(now()) @db.Timestamptz(6)`
- `updatedAt`: `DateTime @updatedAt @db.Timestamptz(6)`
- Index on `createdAt` to support newest-first listing.

## API representation

Matches the `Todo` schema in `contracts/openapi.yaml`:

```json
{
  "id": "3f1c2a9e-6b7d-4f0a-9d5e-2c8b1a7e4d10",
  "description": "Buy milk",
  "createdAt": "2026-12-15T12:00:00.000Z",
  "updatedAt": "2026-12-15T12:00:00.000Z"
}
```
