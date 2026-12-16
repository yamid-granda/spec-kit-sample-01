# Phase 1 Data Model: Shareable Pagination Configuration in the TODO List URL

**Feature**: `specs/003-shareable-pagination-url` | **Date**: 2026-12-15

No persisted entities or database columns are added or changed. The existing `Todo` entity and
API `PaginatedTodos`/`PaginationMetadata` envelope from `specs/002-todo-list-pagination` remain
unchanged. This feature introduces URL-derived pagination configuration as the source of truth for
the TODO list page.

## Entity: Todo (unchanged)

Persisted in PostgreSQL via Prisma; unchanged by this feature. See
`specs/002-todo-list-pagination/data-model.md` for fields and ordering (`createdAt` descending,
tie-broken by `id` descending).

## Entity: Pagination Configuration (derived from URL, not persisted)

The pair of values governing which slice of the TODO collection the list page displays and which
`limit`/`offset` values are sent to `GET /api/v1/todos`.

| Field | Source | Type | Required | Default | Validation / Normalization |
|-------|--------|------|----------|---------|----------------------------|
| `limit` | URL query parameter `limit` | integer | No | `10` | Raw single value must match `/^\d+$/`, parse as a safe integer, and satisfy `0 <= limit <= 100`; missing, repeated, empty, non-integer, negative, unsafe, or `> 100` normalizes to `10`. `limit = 0` is valid (API contract minimum 0). |
| `offset` | URL query parameter `offset` | integer | No | `0` | Raw single value must match `/^\d+$/`, parse as a safe integer, and satisfy `offset >= 0`; missing, repeated, empty, non-integer, negative, or unsafe normalizes to `0`. Out-of-range `offset >= total` is clamped after the list response is known (see state transitions). |

### Source of truth

- The browser URL query string is the **only** source of truth for list pagination configuration.
- `web-app/src/state/listPageState.ts` (in-memory offset) is removed; no sessionStorage/localStorage
  persists pagination.
- URL parameter names and bounds are bound to `contracts/openapi.yaml`:
  - `components.parameters.Limit.name = limit` (`type: integer`, `minimum: 0`, `maximum: 100`,
    `default: 10`)
  - `components.parameters.Offset.name = offset` (`type: integer`, `minimum: 0`, `default: 0`)

### Parameter parsing rules

| URL input (examples) | Parsed `limit` | Parsed `offset` | Canonical URL params (pre-fetch) |
|----------------------|----------------|-----------------|----------------------------------|
| `/?` (no params) | `10` | `0` | `?limit=10&offset=0` |
| `/?limit=25&offset=50` | `25` | `50` | `?limit=25&offset=50` |
| `/?limit=100&offset=0` | `100` | `0` | `?limit=100&offset=0` |
| `/?limit=0&offset=0` | `0` | `0` | `?limit=0&offset=0` |
| `/?limit=101&offset=10` | `10` (invalid limit -> default) | `10` | `?limit=10&offset=10` |
| `/?limit=-1&offset=-5` | `10` | `0` | `?limit=10&offset=0` |
| `/?limit=1.5&offset=abc` | `10` | `0` | `?limit=10&offset=0` |
| `/?limit=&offset=10` | `10` | `10` | `?limit=10&offset=10` |
| `/?limit=10&limit=20&offset=0` | `10` (repeated -> default) | `0` | `?limit=10&offset=0` |
| `/?offset=10&offset=20` | `10` | `0` (repeated -> default) | `?limit=10&offset=0` |
| `/?limit=010&offset=020` | `10` | `20` | `?limit=10&offset=20` |
| `/?foo=bar&limit=20&offset=10` | `20` | `10` | `?foo=bar&limit=20&offset=10` |

Parsing is per-field: an invalid `limit` does not invalidate a valid `offset` (and vice versa).
Unrelated query parameters are never interpreted as pagination settings and are preserved when the
list URL is updated. The canonical URL column shows pre-fetch normalization; an out-of-range parsed
`offset` may be clamped again to the effective last valid page after the list response is known (see
Lifecycle / state transitions).

## Entity: Shareable List URL (browser-visible interface, not persisted)

The canonical browser URL for the TODO list page.

- **Path**: `/` (SPA list route).
- **Canonical query parameters**: exactly one `limit` and one `offset`, each a canonical base-10
  decimal integer with no sign, decimal point, whitespace, or leading zeros (except `0` itself),
  representing the **effective** configuration applied to the displayed page.
- **Ordering**: unrelated parameters preserved first in their current order, followed by `limit`,
  then `offset`.
- **Always present**: both `limit` and `offset` are emitted even when equal to defaults, so copying
  the address captures the complete pagination configuration.
- **Unrelated parameters**: ignored for pagination and preserved byte-for-byte in value when the
  pagination parameters are updated (e.g. `?foo=bar&limit=10&offset=0`).
- **Return navigation**: row action links (`/todos/:id`, `/todos/:id/edit`, `/todos/:id/delete`)
  carry the current list query string (e.g. `/todos/:id?limit=25&offset=50`), and the detail/edit/
  delete pages use that search string when returning to `/`, so the list configuration is restored
  on return.

### URL serialization function contract

`canonicalListSearch(current: URLSearchParams, config: { limit: number; offset: number }): URLSearchParams`

1. Copy all entries from `current` whose keys are neither `limit` nor `offset`, preserving their
   order and values.
2. Append `limit` = canonical decimal string of `config.limit`.
3. Append `offset` = canonical decimal string of `config.offset`.
4. Return the new `URLSearchParams` (no mutation of the input).

A URL is already canonical when it has exactly one `limit` value and one `offset` value, both equal
to the canonical decimal representation of the effective values, and their parameter entries match
the canonical serialization (no invalid/repeated entries).

## Lifecycle / state transitions

```text
URL entered (direct open / reload / shared link / back-forward / list link)
  -> parse `limit` and `offset` (missing/invalid -> defaults 10/0)
  -> if URL not canonical for parsed config:
       replace URL query with canonicalListSearch(existing, parsedConfig) [history replace]
  -> fetch GET /api/v1/todos?limit=<limit>&offset=<offset>
  -> success { items, total, limit, offset }
       total == 0 OR limit <= 0:
         effective = { limit, offset: 0 }
         -> if offset != 0 or URL not canonical(effective): replace URL
         -> show empty items page with total metadata; controls reflect effective config
       offset >= total && total > 0 && limit > 0:
         effectiveOffset = clampOffset(offset, limit, total)  // last non-empty page
         -> replace URL to { limit, offset: effectiveOffset }
         -> fetch effective page and display it
       otherwise:
         -> effective = { limit, offset } (matches response metadata)
         -> display items and controls
  -> error: clear rows/controls, show alert; Retry re-runs from current canonical URL config

User selects Previous:
  -> newOffset = max(0, offset - limit)
  -> push URL with limit unchanged and offset = newOffset
  -> URL effect loads that page

User selects Next:
  -> newOffset = offset + limit
  -> push URL with limit unchanged and offset = newOffset
  -> URL effect loads that page

User adds TODO:
  -> create succeeds
  -> replace URL with limit unchanged, offset = 0 (and unrelated params preserved)
  -> if already at offset 0, reload the first page (new TODO visible, total +1)

User opens View/Edit/Delete on a row:
  -> row link carries current list query string on the action route
  -> action page uses its search string to build return target `/` + search
  -> Cancel / Save / Delete complete / Back returns to list URL
  -> list page parses, canonicalizes, and clamps as needed (e.g. deleted last TODO on last page)
```

### History semantics

| Action | History behavior |
|--------|------------------|
| Previous/Next control | Push a new history entry (`setSearchParams` without `replace`) |
| Initial normalization (missing/invalid/repeated/non-canonical) | Replace current entry (`replace: true`) |
| Out-of-range offset clamping / empty-list offset reset | Replace current entry (`replace: true`) |
| Add TODO resetting offset to 0 | Replace current entry (`replace: true`) |
| Detail/edit/delete return navigation | Existing navigation pushes/replaces normally as routed |

### `limit = 0` behavior

- `?limit=0&offset=0` is valid under the API contract and displays `items: []` with accurate
  `total`, `limit: 0`, `offset: 0` metadata; page shows page 1 of 1 and previous/next are disabled.
- `?limit=0&offset=<nonzero>` is normalized to `offset = 0` because no paging is possible at zero
  page size; URL is replaced to `?limit=0&offset=0`.

## Invariants

1. Every list page load requests the API with the `limit` and `offset` parsed from the current URL
   (never a hard-coded page size).
2. After loading or normalization settles, the URL contains exactly one canonical `limit` and one
   canonical `offset` equal to the effective configuration of the displayed page.
3. A URL copied from the address bar reproduces the same pagination configuration and TODO slice
   in a fresh session for unchanged stored data.
4. Browser back/forward restores both the URL configuration and the corresponding displayed page.
5. Invalid URL pagination values never cause an API request with invalid values and never fail the
   page load; they normalize to defaults and the URL is corrected.
6. Out-of-range offsets show the last valid non-empty page (or empty first page when no TODOs exist)
   with accurate metadata and a corrected URL.
7. Existing list behaviors (newest-first ordering, row actions, add reset to first page, delete
   clamping, empty/loading/error/retry states, mobile/desktop usability) remain unchanged.
