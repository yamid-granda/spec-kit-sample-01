# URL Query Contract: TODO List Pagination

**Feature**: `specs/003-shareable-pagination-url` | **Date**: 2026-12-15

This document defines the user-visible interface contract for pagination configuration in the TODO
list page URL (`/`). It does not change the HTTP API contract; it binds the browser URL query
parameter names, defaults, and bounds to the canonical OpenAPI 3.2.1 contract at
`contracts/openapi.yaml`.

## Source of truth for names and bounds

The canonical OpenAPI contract's `GET /api/v1/todos` operation declares reusable query parameters:

| OpenAPI component | `name` | `in` | Type | Constraints / Default |
|-------------------|--------|------|------|-----------------------|
| `components.parameters.Limit` | `limit` | `query` | `integer` | `minimum: 0`, `maximum: 100`, `default: 10` |
| `components.parameters.Offset` | `offset` | `query` | `integer` | `minimum: 0`, `default: 0` |

The browser list URL MUST use these exact parameter names (`limit`, `offset`) and the same
constraints/defaults. A contract-alignment test compares the web-app URL helper constants with
`contracts/openapi.yaml` so the two cannot drift.

## Query parameter contract

| Parameter | Required | Type | Default | Valid values | Behavior when invalid |
|-----------|----------|------|---------|--------------|-----------------------|
| `limit` | No | non-negative integer | `10` | Single value matching `/^\d+$/`, safe integer, `0 <= value <= 100` | Normalize to `10` and replace URL |
| `offset` | No | non-negative integer | `0` | Single value matching `/^\d+$/`, safe integer, `value >= 0` | Normalize to `0` and replace URL |

Validation is per field. Missing, repeated (more than one occurrence), empty, non-numeric,
negative, fractional, unsafe-integer, or above-maximum values are invalid for that field and fall
back to that field's default; a valid value for the other field is preserved. `limit=0` is valid per
the OpenAPI contract.

## Canonical URL form

After the page settles, the list URL at `/` MUST contain exactly one canonical decimal `limit` and
one canonical decimal `offset`, each reflecting the **effective** configuration applied to the
displayed page:

- Canonical decimal strings have no sign, whitespace, decimal point, exponent, or leading zeros
  (except `0` itself), e.g. `limit=10`, `offset=20`.
- Both parameters are always present, including defaults, e.g. `/?limit=10&offset=0`.
- Parameter ordering: unrelated query parameters preserve their current order first, then `limit`,
  then `offset`.
- Unrelated query parameters are not interpreted as pagination settings and are preserved when the
  pagination parameters are normalized or updated.

Examples:

| Browser URL | Effective config after load | Canonical settled URL |
|-------------|-----------------------------|-----------------------|
| `/` | `limit=10, offset=0` | `/?limit=10&offset=0` |
| `/?limit=25&offset=50` (enough TODOs) | `limit=25, offset=50` | `/?limit=25&offset=50` |
| `/?limit=100&offset=0` | `limit=100, offset=0` | `/?limit=100&offset=0` |
| `/?limit=0` | `limit=0, offset=0` | `/?limit=0&offset=0` |
| `/?limit=101&offset=10` | `limit=10, offset=10` | `/?limit=10&offset=10` |
| `/?limit=-1&offset=-5` | `limit=10, offset=0` | `/?limit=10&offset=0` |
| `/?limit=1.5&offset=abc` | `limit=10, offset=0` | `/?limit=10&offset=0` |
| `/?limit=10&limit=20&offset=0` | `limit=10, offset=0` | `/?limit=10&offset=0` |
| `/?offset=10&offset=20` | `limit=10, offset=0` | `/?limit=10&offset=0` |
| `/?limit=010&offset=020` | `limit=10, offset=20` | `/?limit=10&offset=20` |
| `/?foo=bar&limit=20&offset=10` | `limit=20, offset=10` | `/?foo=bar&limit=20&offset=10` |
| `/?limit=10&offset=999` (10 TODOs total) | `limit=10, offset=0` (clamped) | `/?limit=10&offset=0` |
| `/?limit=10&offset=999` (25 TODOs total) | `limit=10, offset=20` (clamped) | `/?limit=10&offset=20` |
| `/?limit=0&offset=20` | `limit=0, offset=0` | `/?limit=0&offset=0` |

## Out-of-range and empty-list behavior

- If `offset >= total` and `total > 0` and `limit > 0`, the client clamps to the last non-empty
  page offset (`clampOffset(offset, limit, total)`, page-aligned) and replaces the URL with the
  effective `offset` before/while displaying that page.
- If `total = 0` or `limit = 0`, the effective `offset` is `0`; the URL is corrected and the page
  shows the empty items state with accurate metadata and disabled navigation controls.
- Out-of-range offsets and empty lists never cause a page error.

## Navigation and history contract

| User action | URL update | History |
|-------------|------------|---------|
| Select Previous | `offset = max(0, offset - limit)`, `limit` and unrelated params unchanged | Push new entry |
| Select Next | `offset = offset + limit`, `limit` and unrelated params unchanged | Push new entry |
| Initial normalization / correction | Set canonical effective `limit` and `offset` | Replace current entry |
| Out-of-range clamp / empty-list offset reset | Set effective `offset` | Replace current entry |
| Add TODO succeeds | `offset = 0`, keep `limit` and unrelated params | Replace current entry; reload first page even if already at `offset = 0` |
| Browser Back / Forward | Route URL restored by browser | Existing history entries traverse |

## Row action and return navigation contract

- Each list row's View (`/todos/:id`), Edit (`/todos/:id/edit`), and Delete
  (`/todos/:id/delete`) link carries the current list query string as its own query string, e.g.
  `/todos/:id?limit=25&offset=50`.
- Detail, edit, and delete pages treat their query string as an opaque list-return search string
  (they do not interpret `limit`/`offset` as their own configuration) and use `/` + that search
  string for Back, Cancel, Save, and Delete-complete return navigation.
- On return, the list page parses, canonicalizes, and clamps the URL using the rules above, so
  changes that shrink the list (e.g. deleting the last TODO on the last page) move to the last
  non-empty page and update the URL accordingly.

## Aligned HTTP API behavior (unchanged)

The list page continues to call `GET /api/v1/todos?limit=<limit>&offset=<offset>` with the effective
configuration and consume the unchanged `PaginatedTodos` envelope (`items`, `total`, `limit`,
`offset`). The server remains the validation authority for API requests; the browser normalizes
URL values before calling the API so invalid values are never sent from the list page.
