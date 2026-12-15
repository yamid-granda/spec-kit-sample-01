# Feature Specification: Basic Register and Login Flow

**Feature Branch**: `register-and-login`

**Created**: 2026-12-15

**Status**: Draft

**Input**: User description: "create a register and login flow (MVP) (basic) not rocket sience, use the common satandars and JWT"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Register a New Account (Priority: P1)

A visitor creates an account with an email address and password. After successful registration,
the account is persisted and the visitor is signed in (or can immediately sign in) using the same
credentials.

**Why this priority**: Without account creation there are no users to authenticate; registration
is the entry point of the flow.

**Independent Test**: Can be tested by submitting a new email address and valid password on the
registration screen, then confirming the account exists and the user is signed in (or can sign in
with those credentials).

**Acceptance Scenarios**:

1. **Given** no account exists for "user@example.com", **When** the user registers with that email
   and a valid password, **Then** the account is created and the user is signed in.
2. **Given** an account already exists for "user@example.com", **When** the user attempts to
   register with the same email, **Then** registration is rejected with a clear "email already in
   use" style message and no duplicate account is created.
3. **Given** the user submits an invalid email format, an empty password, or a password shorter
   than the minimum length, **When** they submit the registration form, **Then** the account is not
   created and a clear validation message is shown.
4. **Given** a registered account, **When** the stored data is inspected, **Then** the password is
   never stored or returned in plain text.

---

### User Story 2 - Login with Email and Password (Priority: P1)

A registered user signs in with their email address and password and receives a signed JWT access
token that grants access to authenticated areas of the application.

**Why this priority**: Login is the other half of the core flow; without it registered users cannot
access protected content.

**Independent Test**: Can be tested by registering an account, signing out, signing in with the
same credentials, and confirming a valid JWT is issued and accepted by a protected endpoint or
page.

**Acceptance Scenarios**:

1. **Given** a registered user, **When** they sign in with the correct email and password, **Then**
   they receive a valid JWT access token and are taken to the authenticated view.
2. **Given** a registered user, **When** they sign in with an incorrect password, **Then** sign-in
   fails with a generic "invalid email or password" message that does not reveal which field was
   wrong.
3. **Given** an email that is not registered, **When** someone attempts to sign in, **Then**
   sign-in fails with the same generic "invalid email or password" message.
4. **Given** a successful sign-in, **When** the user reloads the application, **Then** their
   signed-in state is preserved until the token expires or they sign out.

---

### User Story 3 - Access a Protected Area and Sign Out (Priority: P2)

A signed-in user can access an authenticated view using their token, and can sign out to end their
session on the device.

**Why this priority**: The token must actually protect something to be meaningful, and users need a
way to end their session. The MVP remains useful with just register and login.

**Independent Test**: Can be tested by requesting a protected view without a token (rejected),
with a valid token (allowed), and after signing out (rejected on the device).

**Acceptance Scenarios**:

1. **Given** no token or an expired/invalid token, **When** a client requests a protected
   endpoint or page, **Then** access is denied with an unauthorized response or redirect to login.
2. **Given** a valid JWT, **When** the user requests a protected endpoint or page, **Then** access
   is granted and the user identity is derived from the token.
3. **Given** a signed-in user, **When** they select sign out, **Then** the token is removed from
   the client, the signed-in view is no longer accessible, and the user is returned to the login
   screen.

---

### Edge Cases

- Emails are normalized (trimmed and compared case-insensitively) so "User@Example.com" and
  "user@example.com" are treated as the same account.
- Leading/trailing whitespace in submitted email is trimmed; passwords are never trimmed.
- Extremely long passwords or malformed request bodies are rejected with a validation error rather
  than a server crash.
- Expired tokens, tampered tokens, and tokens signed with an unknown key are rejected as
  unauthorized.
- Concurrent registration attempts for the same email result in exactly one account; the other
  attempt receives the duplicate-email error.
- The client handles an expired token by clearing the stored token and returning the user to the
  login screen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST be able to register with an email address and a password.
- **FR-002**: System MUST validate email format and require a password of at least 8 characters
  and at most 128 characters.
- **FR-003**: System MUST enforce unique email addresses (case-insensitive) and reject duplicate
  registrations with a clear error.
- **FR-004**: System MUST store passwords only as a strong, salted one-way hash and MUST never
  store, log, or return plain-text passwords.
- **FR-005**: Users MUST be able to sign in with their registered email and password.
- **FR-006**: System MUST issue a signed JWT access token on successful sign-in and registration.
- **FR-007**: Tokens MUST include the user identifier, issue time, and expiry time, and MUST expire
  after a short lifetime (24 hours for the MVP).
- **FR-008**: System MUST reject missing, malformed, expired, or tampered tokens on protected
  endpoints with an unauthorized error.
- **FR-009**: System MUST expose at least one protected resource that requires a valid token and
  returns the signed-in user's basic profile (id and email).
- **FR-010**: System MUST return the same generic error message for unknown email and wrong
  password on sign-in.
- **FR-011**: Users MUST be able to sign out on the client, which discards the stored token and
  returns them to the login screen.
- **FR-012**: System MUST validate all authentication request input and return clear, consistent
  error responses without leaking internal details.
- **FR-013**: The web application MUST provide registration and login screens reachable without
  authentication, and protect authenticated routes so unauthenticated visitors are redirected to
  login.
- **FR-014**: The authentication endpoints and protected profile endpoint MUST be described in the
  project's OpenAPI contract before implementation.

### Key Entities

- **User**: A registered account identified by a unique, normalized email address and a hashed
  password. Stores creation and update timestamps. Exposes only id and email to clients.
- **Access Token**: A signed JWT issued to a user containing the user identifier and expiry;
  held by the client and sent with authenticated requests.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A new user can complete registration in under 1 minute from opening the registration
  screen.
- **SC-002**: A registered user can sign in in under 30 seconds from opening the login screen.
- **SC-003**: 100% of protected requests without a valid token are rejected.
- **SC-004**: No plain-text password appears in any stored record, log, or response (verified by
  automated tests).
- **SC-005**: 100% of authentication requirements and acceptance scenarios are covered by passing
  automated tests, including mobile and desktop viewports for the UI.
- **SC-006**: Validation and authentication errors are presented to the user within 1 second under
  normal local conditions.

## Assumptions

- MVP scope: email/password registration and login, JWT issuance, a protected profile endpoint,
  and client-side sign-out. Out of scope: email verification, password reset, refresh tokens,
  "remember me", OAuth/social login, roles/permissions, MFA, and rate limiting.
- Standard JWT practice: HS256 signed with a server-side secret supplied via environment variable;
  only essential claims (`sub`, `iat`, `exp`) are included.
- Tokens are stored in the client's browser storage and attached as a `Bearer` token in the
  `Authorization` header.
- Password hashing uses a standard adaptive algorithm (e.g., bcrypt or argon2) available in the
  mandated Node.js/TypeScript stack.
- The feature integrates with the existing monorepo (`api` and `web-app` workspaces), PostgreSQL
  through Prisma migrations, and the shared OpenAPI contract mandated by the constitution.
- The application is mobile-first; screens must work on the supported mobile and desktop
  viewports.
