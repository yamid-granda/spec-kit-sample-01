# Phase 0 Research: Shareable Pagination Configuration in the TODO List URL

**Feature**: `specs/003-shareable-pagination-url` | **Date**: 2026-12-15

All technical unknowns from the plan's Technical Context are resolved below. No `NEEDS
CLARIFICATION` items remain.

## 1. URL parameter names and contract alignment

- **Decision**: Use the exact query parameter names `limit` and `offset` on the TODO list URL (`/`).
  These are the names already declared by `contracts/openapi.yaml` (`components.parameters.Limit`
  and `components.parameters.Offset` for `GET /api/v1/todos`). Document the URL query contract in
  `contracts/url-query-contract.md` and add a Vitest contract-alignment test that reads
  `contracts/openapi.yaml` and asserts the URL helper's parameter constants equal the OpenAPI
  parameters' `name` values and that default/maximum constants match the declared schema values.
- **Rationale**: The user explicitly requested OpenAPI-standard query parameter names for the page
  URL. The project's OpenAPI contract is the single source of truth for pagination
  names/defaults/bounds (Constitution I and VI), so reusing `limit`/`offset` keeps URL, API, and
  contract vocabulary identical and avoids introducing page/pageSize aliases.
- **Alternatives considered**: `page`/`pageSize` (rejected: diverges from the OpenAPI contract and
  Constitution VI offset convention; requires conversion and creates two vocabularies); short names
  `l`/`o` (rejected: not self-describing, not OpenAPI contract names); page-number parameter only
  (rejected: cannot represent non-page-aligned offsets and conflicts with the contract's `offset`).
- **Contract impact**: None to root `contracts/openapi.yaml`; no API handler, schema, generated type,
  or OpenAPI version change is needed.

## 2. URL parsing, validation, and canonical serialization

- **Decision**: Add `web-app/src/lib/listUrlParams.ts` with pure helpers:
  - Constants `LIST_LIMIT_PARAM = 'limit'`, `LIST_OFFSET_PARAM = 'offset'`,
    `DEFAULT_LIMIT = PAGE_SIZE (10)`, `MAX_LIMIT = 100`, `DEFAULT_OFFSET = 0`.
  - `parseListPagination(search: URLSearchParams | string): ListPagination`:
    - Missing parameter -> contract default (`limit = 10`, `offset = 0`).
    - Repeated parameter (`getAll(name).length !== 1`) -> invalid -> default for that field.
    - Raw value must match `/^\d+$/`, parse to a safe integer (`Number.isSafeInteger`), and for
      `limit` be `0 <= limit <= 100`; `offset` must be `>= 0`. Anything else (negative sign,
      decimal, exponent, whitespace, empty string, non-numeric text, unsafe integer, `limit > 100`)
      -> default for that field.
    - `limit = 0` is valid per the existing OpenAPI contract (`minimum: 0`).
    - Parsing is per-field: an invalid `limit` does not discard a valid `offset` (and vice versa);
      each invalid field falls back to its own default.
  - `canonicalListSearch(current: URLSearchParams, config: ListPagination): URLSearchParams`:
    copies all unrelated query parameters unchanged, replaces any existing `limit`/`offset` entries
    with exactly one canonical decimal `limit` and one canonical decimal `offset`, and always emits
    both values (including defaults) so the URL reflects the effective configuration. Deterministic
    ordering: unrelated parameters first in their current order, then `limit`, then `offset`.
  - `isCanonicalListSearch(current, config)` or equivalent equality check used before replacing the
    URL to avoid redundant history/replace operations.
- **Rationale**: Parser rules mirror the server-side validation in `api/src/lib/paginationValidation.ts`
  so URL behavior and API validation agree. Pure functions are easy to unit test and keep
  `TodoListPage` simple. Always emitting both parameters makes copied/shared URLs explicit and
  unambiguous. Preserving unrelated parameters satisfies FR-015 without discarding user query data
  (e.g. tracking/other app params).
- **Alternatives considered**: Clamp invalid URL values (rejected for `limit > 100`: spec FR-010
  requires normalization deterministically to contract default or valid effective value; for page
  size the contract default 10 is the safe canonical fallback; `offset` out-of-range is separately
  clamped after the total is known); use `zod` in web-app (rejected: Zod is not a web-app dependency
  and adding it is unnecessary for two integer query params); silently ignore malformed values
  without fixing the URL (rejected: FR-005 requires the URL reflect effective values); drop
  unrelated params (rejected: unnecessary destructive behavior).
- **Edge note**: A raw `?limit=010&offset=010` parses as `10`/`10` under `/^\d+$/` and is
  canonicalized to `?limit=10&offset=10`; the URL differs from canonical form so it is replaced.

## 3. URL as source of truth and React Router integration

- **Decision**: `TodoListPage` uses `useSearchParams` (and `useLocation` for building row links)
  instead of `web-app/src/state/listPageState.ts`. The current configuration is derived from
  `searchParams` on every render via `parseListPagination`. An effect keyed on the effective
  `limit`/`offset` values:
  1. Canonicalizes the URL with `setSearchParams(canonicalSearch, { replace: true })` when the
     current URL is not exactly the canonical representation (missing params, invalid values,
     repeated params, leading zeros, ordering). This corrects the URL without adding a history
     entry.
  2. Fetches `listTodos({ limit, offset })` using the parsed values (never invalid values).
  3. On success, computes the effective configuration:
     - `effectiveLimit = response.limit` (trusted valid contract metadata; matches requested valid
       `limit`).
     - If `total === 0` or `limit <= 0`, `effectiveOffset = 0`.
     - Else if requested `offset >= total`, `effectiveOffset = clampOffset(offset, limit, total)`
       (last non-empty page).
     - Else `effectiveOffset = response.offset` (equals requested offset).
     If the effective configuration differs from the requested/URL configuration, replace the URL
     with the effective canonical values and refetch/settle on that effective page. Avoid duplicate
     fetches or loops by comparing requested vs effective values before updating and using a
     cancellation/request-version guard for stale responses.
  4. Sync page info from the response (`total`, `limit`, `offset`) and keep existing loading, empty,
     error, and retry semantics.
- **Rationale**: The browser URL is the only source of truth, so reload, direct open, copied links,
  and browser back/forward work automatically without session storage. `react-router` v8's
  `useSearchParams` updates history correctly when `{ replace: false }` (default) is used. Pure
  derivation avoids synchronization bugs between memory state and URL.
- **History semantics decision**:
  - Previous/next control clicks: update URL with a new history entry (`setSearchParams` without
    `replace`), so browser back/forward move between visited pages (FR-007, SC-004).
  - Initial canonicalization of missing/invalid URL values, out-of-range offset clamping, and
    mutation-driven config changes (add resetting offset to 0; delete/page-shrink clamping): update
    URL with `{ replace: true }` so correcting state does not add confusing history entries.
    Previous/next remain pushed entries.
  - Row action return paths reuse the list's stored query string via normal navigation, preserving
    history entries already visited.
- **Alternatives considered**: Keeping `listPageState.ts` mirrored to the URL (rejected: two sources
  of truth drift on reload/back/forward); using `window.location` directly instead of React Router
  (rejected: full reloads, loses SPA behavior and router history integration); storing config in
  `sessionStorage` (rejected: not shareable across sessions and violates the shareable-URL goal);
  fetching before canonicalizing and letting the effect re-run (rejected: risks duplicate requests
  or invalid API calls; canonicalization is synchronous and does not need to trigger a second
  fetch for the same effective values).

## 4. Preserving pagination configuration across row actions

- **Decision**: In `TodoListPage`, build row action links (`View`, `Edit`, `Delete`) with the current
  list query string appended to the resource path, e.g.
  `/todos/:id?limit=10&offset=20` (carry `location.search` as-is, preserving unrelated params too).
  In `TodoViewPage`, `TodoEditPage`, and `TodoDeletePage`, derive the list return target from
  `useLocation().search` via a small helper (e.g. `listPathWithSearch(search)` returning
  `/${search}` or `/`), and use that target for the "Back to TODO list" link, Cancel buttons, and
  post-save/post-delete `navigate(...)`. These pages do not interpret `limit`/`offset` themselves;
  the query string is carried only for returning to the list.
- **Rationale**: Preserves the existing 002 pagination-consistency behavior (FR-014) now that page
  state lives in the URL, including on reload of a detail/edit/delete page. Carrying the full list
  query string means returning to the list restores the same effective config, which then re-clamps
  if totals changed (e.g. delete last TODO on last page → list loads offset, sees out-of-range, clamps
  and replaces URL).
- **Alternatives considered**: React Router `location.state` hidden state (rejected: lost on detail
  page reload and not shareable; query string is simpler and inspectable); only carrying
  `limit`/`offset` and dropping unrelated params (rejected: inconsistent with preservation on the
  list page); relying purely on browser Back from detail pages (rejected: Cancel/Save explicit
  return links and `navigate` need deterministic targets, and direct-opened detail URLs should return
  to the configured list).
- **Layout note**: The global header home link is not part of this feature's return flows; row
  action links and their page controls are. Existing focused tests cover row action return flows.

## 5. Custom `limit`, `limit=0`, empty list, errors, and loading

- **Decision**:
  - Honor any valid URL `limit` (including non-default, e.g. `?limit=25&offset=50`): call
    `listTodos({ limit, offset })` with parsed values; previous/next step uses the effective
    `limit`; `PaginationControls` already accepts `limit`, `offset`, `total` and computes page
    count/status from them. Remove the hard-coded `PAGE_SIZE` request in `TodoListPage`; keep
    `PAGE_SIZE` as default (10). When `limit = 0`, the list displays the empty items state with
    accurate total metadata; navigation is disabled because no paging is possible, and the URL is
    canonicalized to `offset = 0` (`limit=0&offset=0`).
  - Previous: `Math.max(0, offset - limit)`; Next: `offset + limit`. Disabled conditions stay as
    currently computed by `PaginationControls` (`offset > 0` and `limit > 0 && offset + limit <
    total`). Update URL first; the URL effect performs the fetch.
  - Add TODO: on successful create, keep the current `limit` and unrelated params but replace
    `offset` with `0` (`replace: true`), causing the list to load the first page with the new newest
    TODO visible. If already at offset 0, reload explicitly (existing behavior expects a reload
    after create).
  - Out-of-range offset: existing two-step clamp logic moves into URL canonicalization: request the
    URL offset, and when `total > 0` and `offset >= total`, compute `clampOffset`, replace URL to
    effective offset, and fetch/display that page. For `total = 0`, replace URL offset to 0 and show
    empty state.
  - Loading, empty, error, retry: retain existing state handling (`loading`, `loadError`,
    `isEmpty`, `Retry`), but retry fetches the configuration from the current URL; URL
    canonicalization still applies. Clear stale rows on load start/error as today. On error during a
    URL-driven change, preserve canonical URL config and show the alert without stale data.
  - Stale requests: use a cancellation flag or request counter in the effect cleanup so fast
    navigation/back-forward does not apply an older response to a newer URL configuration.
- **Rationale**: Satisfies FR-012, FR-013, FR-016, FR-017 and preserves 002 edge-case behavior.
  Deriving fetches from URL state centralizes navigation logic and avoids double-fetch races.
- **Alternatives considered**: Keeping a local `offset` state updated alongside URL (rejected:
  duplicate state can diverge during back/forward); hard-coding page size 10 and ignoring URL
  `limit` (rejected: violates FR-009 and shareable page size); showing an error for invalid URL
  values (rejected per spec Assumptions: normalize instead).

## 6. Testing strategy and existing test migration

- **Decision**:
  - **Unit tests** (`web-app/tests/listUrlParams.test.ts`): parse defaults/missing, valid custom
    `limit`/`offset`, max `limit=100`, `limit=0`, invalid per-field cases (negative, decimal,
    non-numeric, empty, repeated, >100, unsafe integer) falling back independently, canonical
    serialization (always emits both params, preserves unrelated params, removes duplicates,
    deterministic order), and canonical equality check.
  - **Contract-alignment test** (`web-app/tests/urlContractAlignment.test.ts`): read
    `contracts/openapi.yaml` and assert the URL helper constants equal OpenAPI `Limit`/`Offset`
    parameter names and defaults/max bounds, satisfying FR-001/FR-018.
  - **Component tests**:
    - `TodoListPage.test.tsx`: update `MemoryRouter` helper to accept initial entries
      (`/?limit=...&offset=...`) and observe current location (e.g. a probe route/component or
      `useLocation` display) to assert URL updates. Cover: default URL canonicalizes to
      `/?limit=10&offset=0`; custom URL fetches with URL values and renders matching page; previous/
      next updates URL and fetch; URL query changes via history re-fetch; invalid URL normalized to
      defaults before/while fetching; out-of-range offset clamps and updates URL; `limit=0` behavior;
      add preserves limit and resets offset; row action links include search; error/empty states
      preserved; unrelated params preserved. Remove `resetListOffset` imports/calls from
      `TodoListPage.test.tsx`, `TodoListPageConsistency.test.tsx`, and `web-app/tests/setup.ts`.
    - `TodoListPageConsistency.test.tsx`: update "remembered offset" tests to start from list URLs
      with `offset=10`/`offset=20`; verify out-of-range URL clamps and URL updates; delete last TODO
      returns via query-preserving link/navigation to `/?limit=10&offset=10`, clamps to last page,
      and updates URL.
    - `TodoViewPage.test.tsx`, `TodoEditPage.test.tsx`, `TodoDeletePage.test.tsx`: extend/adjust
      render helpers to pass a list query string on detail URLs and assert Back/Cancel/Save/Delete
      return targets preserve that search; existing behavior tests remain.
  - **Playwright E2E** (`web-app/e2e/todos-pagination-url.spec.ts` + updates to existing pagination
    specs): seed >20 TODOs; verify direct `/?limit=5&offset=5` loads the exact API slice with 5 per
    page; reload restores; copied URL opened in a fresh browser context/page (same storage via API
    seeding) shows same config/slice; previous/next updates URL and browser back/forward restores
    page and URL; no-params URL canonicalizes to `limit=10&offset=0`; invalid (`limit=101`,
    `offset=abc`, repeated params) and out-of-range offset normalize and update URL; unrelated
    query param preserved; view/edit/delete return preserves configured page URL; add resets offset
    to 0 while keeping custom limit; delete last TODO on last page clamps and updates URL; existing
    pagination/consistency specs updated for canonical URLs. All E2E run in `mobile` (390×844) and
    `desktop` (1440×900) projects per existing `playwright.config.ts`.
  - **Gates**: `pnpm contract:lint`, `pnpm contract:types`, `pnpm lint`, `pnpm fmt:check`,
    `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, and commitlint. No new test tooling.
- **Rationale**: Maps every FR/AS to automated coverage under Constitution IV, maintains strict
  types and contract alignment, and removes obsolete in-memory state tests cleanly.
- **Alternatives considered**: E2E-only coverage for URL behavior (rejected: pure parser and edge
  cases are faster/more precise in Vitest and required for regression safety); keeping
  `listPageState.ts` for backward compatibility (rejected: dead dual source of truth; remove module
  and its test setup hook).

## 7. Scope boundaries and non-changes

- **Decision**: Do not modify the API workspace, OpenAPI contract, Prisma schema/migrations,
  generated types, pagination response envelope, `PaginationControls` props/UI (unless a tiny
  no-op test adjustment is needed), or support for other viewports. No new routes or page-size
  selector widget are introduced; page size is configured via the URL `limit` parameter and the
  existing default/controls.
- **Rationale**: The API already supports the required query parameters and envelope; the spec
  focuses on the list page URL as a shareable representation and preserving existing behavior.
- **Alternatives considered**: Adding server-side changes (unnecessary); adding a UI page-size
  selector (explicitly out of scope in spec assumptions); persisting URL config server-side
  (unnecessary and out of scope).
