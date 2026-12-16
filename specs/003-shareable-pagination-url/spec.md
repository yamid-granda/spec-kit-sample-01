# Feature Specification: Shareable Pagination Configuration in the TODO List URL

**Feature Branch**: `003-shareable-pagination-url`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "in the todo list page reflects the pagination config in the URL, the objective it to allow users to easy share the page url with the configured page url params currently users are not allowed to shared the URL with the page config use a OpenApi standard for the url query params names"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open a Shared TODO List URL With Pagination Configuration (Priority: P1)

A user opens a TODO list link that carries pagination settings in its query string and sees exactly
the page size and starting position requested by the link, with the displayed page, TODO slice,
and pagination controls matching that configuration.

**Why this priority**: Shareable URLs that faithfully restore the configured page are the core
outcome of this feature. Without this, users cannot hand a colleague a link to the exact slice of
TODOs they are discussing.

**Independent Test**: Can be fully tested by opening a TODO list URL containing valid pagination
query parameters in a fresh browser session, then confirming that the page size, starting position,
displayed TODOs, page information, and controls match the URL.

**Acceptance Scenarios**:

1. **Given** a TODO list URL without pagination query parameters, **When** the user opens it,
   **Then** the list loads with the default configuration (page size 10, starting position 0) and
   the URL reflects that effective configuration.
2. **Given** a TODO list URL with a valid page size and starting position, **When** the user opens
   it in a new browser session or tab, **Then** the list loads the TODOs for that exact
   configuration and displays the matching page information and controls.
3. **Given** a user is viewing a configured TODO page, **When** the user copies the browser URL and
   shares it with another user, **Then** the recipient sees the same pagination configuration and
   the same slice of TODOs for the same stored data.
4. **Given** a TODO list URL with a valid page size different from the default, **When** the user
   reloads the page, **Then** the same page size is applied and the list continues to show the same
   slice of TODOs.

---

### User Story 2 - Keep the URL Synchronized While Navigating Pages (Priority: P2)

A user moves between pages using the previous and next controls, and the browser URL updates each
time so that the address shown always represents the page currently displayed. Browser back and
forward navigation also restore the corresponding pagination configuration and TODO slice.

**Why this priority**: A URL can only be shared reliably if it continuously reflects the live state
as the user navigates. Back and forward support is part of normal web navigation expectations.

**Independent Test**: Can be fully tested by navigating through multiple pages with the previous and
next controls, observing the URL after each change, then using browser back and forward and
confirming both the URL and the displayed TODOs follow the navigation history.

**Acceptance Scenarios**:

1. **Given** the user is on the first page, **When** the user selects the next control, **Then**
   the next page of TODOs is shown and the URL updates to the new starting position while retaining
   the page size.
2. **Given** the user is on a later page, **When** the user selects the previous control, **Then**
   the previous page of TODOs is shown and the URL updates to the previous starting position while
   retaining the page size.
3. **Given** the user navigated from page 1 to page 3, **When** the user uses browser back,
   **Then** page 2's TODOs and pagination configuration are restored and the URL matches page 2.
4. **Given** the user used browser back from page 3 to page 2, **When** the user uses browser
   forward, **Then** page 3's TODOs and pagination configuration are restored and the URL matches
   page 3.

---

### User Story 3 - Preserve Pagination Configuration Across Other TODO Actions (Priority: P3)

A user working on a later page views, edits, or deletes a TODO and returns to the list, or adds a
TODO, and the pagination configuration behaves consistently with the existing pagination rules
while the URL continues to represent the effective page.

**Why this priority**: Pagination consistency already exists for row actions and mutations; URL
reflection must not regress that behavior. The core shareable URL experience works without this
story, but it keeps the feature coherent across the whole list workflow.

**Independent Test**: Can be fully tested by opening a configured later page, performing view,
edit, delete, and add actions, and confirming that the URL and displayed page always remain
consistent with the existing pagination consistency behavior.

**Acceptance Scenarios**:

1. **Given** the user is on a configured later page, **When** the user opens a TODO's view, edit, or
   delete page and then returns to the list, **Then** the user returns to the same pagination
   configuration unless the list changed such that the page no longer exists.
2. **Given** the user is on a later page with a configured page size, **When** the user adds a new
   TODO, **Then** the list shows the first page with the same configured page size and the URL
   reflects starting position 0.
3. **Given** the user is on the last page with a single TODO and earlier pages exist, **When** the
   user deletes that TODO, **Then** the list moves to the previous page and the URL reflects the
   effective starting position of that page.
4. **Given** the user's configured starting position is at or beyond the total number of TODOs,
   **When** the list loads, **Then** the list shows the last valid page (or the first page when no
   TODOs exist) and the URL is updated to the effective starting position.

---

### Edge Cases

- The URL contains no pagination query parameters: the default page size (10) and starting
  position (0) are applied and reflected in the URL.
- The URL contains a page size of 100 (the contract maximum): the list applies it and requests at
  most 100 TODOs.
- The URL contains invalid `limit` or `offset` values (negative, non-integer, empty, repeated,
  unsafe integer, or `limit` above 100): values are normalized per FR-010 (invalid fields fall back
  to their contract defaults; valid fields are kept) without failing the page load. A page size of 0
  is valid under the contract and displays an empty page with accurate metadata and disabled
  navigation as noted in Assumptions.
- The URL contains a starting position at or beyond the total number of TODOs: the list displays the
  last valid non-empty page per FR-011 (or the empty first page when no TODOs exist) and the URL
  reflects the effective starting position.
- The list is empty: the URL still reflects the effective pagination configuration and an empty
  list is shown.
- Browser reload or opening a copied URL in a new tab or session restores the configuration without
  relying on any prior in-session state.
- The URL changes via browser back or forward: the list reloads or re-renders the page matching the
  URL, including page size and starting position, and keeps controls consistent.
- Unrelated query parameters in the URL do not alter pagination behavior and are not treated as
  pagination settings.
- Storage unavailability while loading a page from a URL: the existing error state and retry
  behavior apply and no stale TODO data is displayed.
- Pagination controls and URL-synchronized behavior remain usable at mobile and desktop viewports.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The TODO list page's pagination configuration MUST be represented in the browser URL
  as query parameters named `limit` and `offset`, matching the project's OpenAPI contract parameter
  names for page size and starting position. No other parameter names may be used for this purpose.
- **FR-002**: The URL's `limit` query parameter MUST represent the configured page size, using the
  OpenAPI contract's non-negative integer definition, default of 10, and maximum of 100.
- **FR-003**: The URL's `offset` query parameter MUST represent the configured starting position,
  using the OpenAPI contract's non-negative integer definition and default of 0.
- **FR-004**: Opening, reloading, or navigating directly to a TODO list URL MUST load the list using
  the pagination configuration expressed by the URL, independent of any in-memory state from a
  previous session or navigation.
- **FR-005**: The browser URL MUST reflect the effective pagination configuration applied to the
  displayed list, including when the user opens a URL without pagination parameters or with values
  that are invalid or out of range. Invalid values are normalized per FR-010 and out-of-range
  offsets are clamped per FR-011; the URL MUST be corrected to show the effective `limit` and
  `offset` values. The canonical URL MUST contain exactly one `limit` and one `offset` in canonical
  base-10 decimal form (leading zeros removed), both parameters present even when equal to defaults,
  with unrelated query parameters preserved in order first and followed by `limit` then `offset`.
- **FR-006**: Every pagination change caused by the previous and next controls MUST update the
  browser URL to the new `limit` and `offset` values and display the corresponding page of TODOs.
  The configured page size MUST be retained when changing pages.
- **FR-007**: Browser back and forward navigation MUST restore the corresponding URL pagination
  configuration and display the matching TODO page.
- **FR-008**: A URL copied while viewing any configured page MUST reproduce the same page size,
  starting position, displayed TODO slice, page information, and control states when opened by
  another user or in another browser session, given the same stored TODOs.
- **FR-009**: The list MUST load TODO data using the `limit` and `offset` values from the URL and
  MUST honor a valid non-default `limit` from the URL rather than always requesting the default page
  size.
- **FR-010**: Invalid `limit` or `offset` URL values (negative, non-integer, empty, repeated, unsafe
  integer, or `limit` above 100) MUST be normalized deterministically to that field's contract default
  (`limit=10`, `offset=0`), MUST NOT prevent the list from loading, and MUST be reflected in the
  corrected URL. Parsing is per field: an invalid value for one parameter MUST NOT discard a valid
  value for the other. Out-of-range offsets are handled per FR-011.
- **FR-011**: When the requested `offset` is at or beyond the total number of TODOs, the list MUST
  show the last valid page (or the empty first page when no TODOs exist) and update the URL to the
  effective `offset`, preserving the existing out-of-range behavior. When `limit=0`, the effective
  `offset` MUST be `0`, the URL MUST be corrected to `limit=0&offset=0`, and previous/next navigation
  MUST be disabled because no paging is possible.
- **FR-012**: Pagination controls, page information, and the total count MUST reflect the
  configuration from the URL, including when the page size is non-default.
- **FR-013**: Adding a TODO MUST continue to place the user on the first page (starting position 0)
  while preserving the configured page size, and the URL MUST reflect the resulting configuration.
- **FR-014**: Returning to the TODO list after viewing, editing, or deleting a TODO from a configured
  page MUST preserve the pagination configuration (subject to existing clamping rules when the list
  changes), and the URL MUST continue to reflect the effective configuration.
- **FR-015**: Unrelated query parameters in the TODO list URL MUST NOT be interpreted as pagination
  settings or change pagination behavior, and MUST be preserved when the list URL's pagination
  parameters are normalized or updated.
- **FR-016**: Existing list behaviors—newest-first ordering, empty state, loading state, storage
  error handling, retry, and per-row view/edit/delete actions—MUST remain intact when pagination is
  driven by the URL.
- **FR-017**: URL-synchronized pagination MUST remain usable and accessible at both mobile and
  desktop viewports.
- **FR-018**: The pagination query parameter names, types, defaults, and maximum MUST stay aligned
  with the project's OpenAPI contract; if any contract detail changes, the list URL representation
  MUST follow the contract rather than introducing divergent names or bounds.

### Key Entities

- **Pagination Configuration**: The pair of page size (`limit`) and starting position (`offset`)
  that determines which slice of TODOs the list page displays, represented both in the URL query
  string and in the request to the TODO list service.
- **Shareable List URL**: The browser address for the TODO list page containing the pagination
  configuration query parameters needed to restore the same view for another user or session.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of TODO list URLs with valid `limit` and `offset` values open, reload, and restore
  the exact configured page size, starting position, and TODO slice.
- **SC-002**: 100% of URLs copied from a configured TODO list page and opened in a fresh session
  display the same pagination configuration and TODO slice for unchanged data.
- **SC-003**: 100% of previous/next navigation actions update the URL to the effective `limit` and
  `offset` within the same page update, with no navigation to a page whose URL disagrees with the
  displayed TODOs, and each page change completes within 2 seconds end to end.
- **SC-004**: 100% of browser back and forward actions restore the URL and displayed page to the
  matching history entry.
- **SC-005**: 100% of tested invalid or out-of-range URL pagination values result in a successful
  list load with the effective configuration reflected in the URL and no unhandled error.
- **SC-006**: 100% of TODOs remain on exactly one page with no duplicates or omissions when paging
  through configured URLs, preserving newest-first ordering.
- **SC-007**: 100% of existing pagination, list action, empty/loading/error state, and add/delete
  consistency behaviors continue to pass when the list page is opened with or without URL
  pagination parameters.
- **SC-008**: 100% of URL-driven pagination controls are usable and verified at both mobile and
  desktop viewports.

## Assumptions

- The project OpenAPI contract defines the standard pagination query parameter names as `limit`
  (page size) and `offset` (starting position); these exact names are used in the browser URL so
  the contract and page URL share one vocabulary.
- This feature builds on `specs/002-todo-list-pagination/spec.md`. It replaces that specification's
  assumption that the current page is held only in application state and is not encoded in the
  browser URL; all other pagination semantics, defaults, bounds, ordering, and consistency rules
  remain unchanged.
- Valid URL pagination values follow the API contract: `limit` is a non-negative integer with
  default 10 and maximum 100; `offset` is a non-negative integer with default 0. The existing
  contract does not declare a minimum greater than 0 for `limit`; a value of 0 is treated as a valid
  contract value and the list displays an empty page with accurate metadata, normalizes the effective
  offset to 0 (`limit=0&offset=0`), and disables previous/next navigation because no paging is
  possible.
- Invalid URL pagination values are normalized to their field contract defaults rather than shown as
  an error page, and out-of-range offsets clamp to the last valid page per existing pagination
  consistency rules; normalization produces a canonical URL for the effective configuration.
- Pagination changes made through list navigation create browser history entries so back and
  forward navigation can restore prior pages; correcting a malformed URL to its effective canonical
  values does not add an extra history entry.
- Unrelated query parameters are out of scope for pagination behavior; only `limit` and `offset`
  govern pagination, and all unrelated query parameters are preserved when pagination parameters
  are normalized or updated.
- The page size remains controlled through URL configuration and the existing pagination controls;
  this feature does not require adding a new page-size selector widget beyond reflecting and
  honoring the configured `limit` in the URL.
- Existing API behavior and the OpenAPI contract's pagination semantics do not change; the API
  continues to receive `limit` and `offset` as its list request parameters.
