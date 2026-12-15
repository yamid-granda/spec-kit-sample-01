# Phase 1 Data Model: TODO List Pagination

**Feature**: `specs/002-todo-list-pagination` | **Date**: 2026-12-15

No persisted entities or database columns are added or changed. The existing `Todo` entity is
unchanged; this feature adds a read-only pagination envelope (`Page`) over the ordered TODO
collection and query-parameter validation rules.

## Entity: Todo (unchanged)

Represents a single TODO persisted in PostgreSQL via Prisma.

| Field | Type (persistence) | API/JSON type | Rules |
|-------|--------------------|---------------|-------|
| `id` | UUID primary key (internal identifier) | string (uuid) | Generated on create; immutable; used for resource addressing and deterministic tie-break ordering |
| `description` | text | string | Required, non-empty after trimming; no maximum length; unchanged by this feature |
| `createdAt` | timestamptz | string (date-time, UTC ISO-8601) | Set automatically on creation; immutable; primary ordering key descending |
| `updatedAt` | timestamptz | string (date-time, UTC ISO-8601) | Set on creation; refreshed on update; unchanged by this feature |

### Ordering for pagination

- Canonical list order: newest-created first — `createdAt` descending, tie-broken by `id`
  descending so every TODO has a stable position across pages.
- The existing `@@index([createdAt])` on the Prisma `Todo` model is reused; no migration is
  needed.

### Persistence mapping (unchanged)

- Prisma model `Todo`: `id String @id @default(uuid()) @db.Uuid`,
  `description String @db.Text`, `createdAt DateTime @default(now()) @db.Timestamptz(6)`,
  `updatedAt DateTime @updatedAt @db.Timestamptz(6)`, `@@index([createdAt])`.

## Entity: Page (API response concept, not persisted)

A bounded slice of the ordered TODO collection plus metadata.

| Field | Type (API/JSON) | Rules |
|-------|-----------------|-------|
| `items` | array of `Todo` | At most `limit` elements (and never more than 100); ordered newest-created first; empty array when `total = 0` or `offset >= total` |
| `total` | integer | Total matching TODOs in the list; `>= 0`; accurate for the response snapshot |
| `limit` | integer | Effective page size applied; `0 <= limit <= 100`; equals requested `limit`, or `10` when omitted |
| `offset` | integer | Effective starting position applied; `>= 0`; equals requested `offset`, or `0` when omitted |

### Pagination envelope schema

Defined in `contracts/openapi.yaml` as:

- `PaginationMetadata` (reusable shared schema required by Principle VI): required integer fields
  `total`, `limit`, `offset`.
- `PaginatedTodos`: `allOf` of `PaginationMetadata` and an object with required `items` array of
  `Todo` (`maxItems: 100`).

JSON example (default request `GET /api/v1/todos`):

```json
{
  "items": [
    {
      "id": "3f1c2a9e-6b7d-4f0a-9d5e-2c8b1a7e4d10",
      "description": "Buy milk",
      "createdAt": "2026-12-15T12:00:00.000Z",
      "updatedAt": "2026-12-15T12:00:00.000Z"
    }
  ],
  "total": 25,
  "limit": 10,
  "offset": 0
}
```

## Request parameters: `limit` and `offset` (not persisted)

| Parameter | Location | Type | Required | Default | Constraints |
|-----------|----------|------|----------|---------|-------------|
| `limit` | query | integer | No | `10` | Non-negative integer; `0 <= limit <= 100`; values `> 100` rejected |
| `offset` | query | integer | No | `0` | Non-negative integer; no upper bound beyond safe integer range |

## Validation rules

- `limit` and `offset` are parsed from raw query strings as base-10 non-negative integers; no
  implicit coercion of floats, negatives, empty strings, non-numeric text, or repeated/array values.
- Missing `limit` applies `10`; missing `offset` applies `0`.
- Any invalid value (`limit > 100`, negative `limit`, negative `offset`, non-integer, non-numeric,
  empty, repeated parameter) returns `400` with `ErrorResponse`:
  `error.code = "VALIDATION_ERROR"`, a human-readable `error.message`, and `error.fieldErrors`
  containing a message per invalid field (`limit` and/or `offset`). No `items` or other TODO data
  is returned. Stored TODOs are not modified.
- `offset >= total` is valid and returns `200` with `items: []` and the requested/effective
  `total`, `limit`, and `offset` (never an error).
- `total = 0` returns `items: []`, `total: 0`, effective `limit` and `offset`.
- `limit = 0` is valid and returns `items: []` with accurate metadata.

## Lifecycle / state transitions

No new persisted lifecycle. Read-side behavior for `GET /api/v1/todos?limit=&offset=`:

```text
read(limit?, offset?)
  -> validate/apply defaults (limit = 10, offset = 0)
  -> invalid? -> 400 VALIDATION_ERROR { fieldErrors }, no TODO data
  -> query snapshot:
       items = newest-first TODOs[offset .. offset + limit)
       total = count(all TODOs)
  -> 200 PaginatedTodos { items, total, limit, offset }
```

### Client page-state behavior

```text
page state (offset, limit = 10) held in SPA memory; refresh/open list -> offset = 0

load(offset) -> GET /todos?limit=10&offset=offset
  success { items, total, limit, offset }
    total = 0                  -> show empty first page, controls disabled
    offset >= total && total>0 -> clamp to last non-empty page offset and refetch
    otherwise                  -> show items, page = offset/limit + 1 of ceil(total/limit)

add TODO -> create succeeds -> reset offset = 0 -> reload first page (new TODO visible, total +1)
navigate to delete page -> delete confirmed -> return to list with saved offset -> clamp if needed
load failure -> clear rows/controls, show distinct error alert (no stale data, not empty state)
```

## Invariants

- Every list response contains at most 100 TODOs (`limit <= 100`).
- Paging from first to last page with a fixed dataset yields every TODO exactly once, in
  newest-first order, with no duplicates or omissions.
- Response metadata always reflects the applied defaults/values (`limit`, `offset`) and the total
  count from the same query snapshot.
- No new user-facing TODO attributes are introduced.
