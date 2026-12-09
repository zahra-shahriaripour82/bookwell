# ADR-004: CSRF protection

Status: Accepted · Date: 2026-11-17 · Built: 2026-12-09

## Context

CoachSlot authenticates users with the `co-slot` session cookie (HttpOnly, Secure, SameSite=Lax), see ADR-003.

A malicious website may try to make a logged-in user's browser send a request to our API
(for example "log out everywhere" or "cancel a booking"). The browser can attach the user's
session cookie automatically, so the server would think the user sent it. This is
Cross-Site Request Forgery (CSRF). The attacker never sees the cookie; they only make the browser use it.

OWASP (CSRF Prevention Cheat Sheet) says SameSite is useful defense in depth, but not enough on its own.

## Decision

We use three layers of CSRF protection:

1. **Cookie:** keep `co-slot` as `SameSite=Lax`, `HttpOnly` and `Secure`.
2. **JSON only:** POST, PUT, PATCH and DELETE endpoints accept only `Content-Type: application/json`.
   Any other content type (including `text/plain` and form types) is rejected with 415.
3. **Origin check:** every state-changing request (POST, PUT, PATCH, DELETE) must have an `Origin`
   header that exactly matches our allow list:
   - `https://coachslot-web.onrender.com`
   - `http://localhost:3000`

   The list is read from the `ALLOWED_ORIGINS` environment variable.
   If `Origin` is missing, we check the host of the `Referer` header instead.
   If both are missing, or `Origin` is `null`, or the origin is not on the list, we reject with 403.

GET endpoints must never change state.

## Why

- `SameSite=Lax` stops the browser from sending the cookie on cross-site POST requests,
  but still sends it when a user follows a link to us (a top-level GET).
- An HTML form cannot send `application/json`, so a simple hidden form on another site can't call our API.
  JSON-only is not a full defense by itself, because an API that also accepts `text/plain` can be tricked.
- The Origin check is our own server-side check of where the request comes from, so we don't rely only on the browser.
- Together these layers cover each other's gaps. None of them helps against XSS, so preventing XSS stays important.

## Consequences

- All state-changing browser requests must come from an allowed origin.
- The allowed origins must be configured on the backend (`ALLOWED_ORIGINS` on Render and locally).
- CORS must allow only these origins, and never `*` together with credentials.
- **Tests:** every e2e POST test must send `.set('Origin', 'http://localhost:3000')`, or it will get 403.
- **Manual testing:** curl commands must add `-H 'Origin: http://localhost:3000'`.
- Non-browser clients (scripts, a future mobile app) will need their own authentication policy.

## Implementation

Built on 2026-12-09.

- `apps/api/src/common/csrf.guard.ts`: one global guard, registered as `APP_GUARD` in `AppModule`, so every route is protected, also new ones. GET, HEAD and OPTIONS are not checked.
- The guard checks `Content-Type` first (415), then `Origin` (403). When `Origin` is missing, it uses the origin part of `Referer`. An invalid `Referer` also gets 403, not 500.
- `ALLOWED_ORIGINS` is a comma-separated list. If it is not set, only `http://localhost:3000` is allowed, so a production server without it blocks every POST (it fails safe). On Render it is `https://coachslot-web.onrender.com`.
- Browser requests reach the API through the Next.js `/api` rewrite, which passes `Origin` and `Referer` on unchanged.
- Tests: `apps/api/test/csrf.e2e-spec.ts` (12 tests). The other e2e tests send the headers in `FROM_OUR_SITE` from `apps/api/test/helpers.ts`.
