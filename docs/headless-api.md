# Headless API

The same Laravel app serves two kinds of starter kit:

- `inertia-react`: the React app in `resources/js`, which Laravel serves. This is the default.
- The headless kits, `kits/tanstack-start` and `kits/nuxt`: a frontend Laravel doesn't serve, calling Laravel with `fetch` and the browser's session cookie.

This page is what the headless kits are built from: how to switch the backend over, how to call it, and every endpoint with its JSON. Keyring's own guide to this setup is [Headless Frontends](https://github.com/entity/keyring/blob/main/docs/headless.md). Read its [One Origin](https://github.com/entity/keyring/blob/main/docs/headless.md#one-origin), [Pages as JSON](https://github.com/entity/keyring/blob/main/docs/headless.md#pages-as-json) and [Where Each Answer Goes](https://github.com/entity/keyring/blob/main/docs/headless.md#where-each-answer-goes) sections alongside this one.

- [The Layout](#the-layout)
- [Environment Variables](#environment-variables)
- [What Headless Mode Changes](#what-headless-mode-changes)
- [Calling Laravel](#calling-laravel)
- [Answers Every Route Can Give](#answers-every-route-can-give)
- [Endpoints](#endpoints)
    - [GET /api/me](#get-apime)
    - [The App's Pages](#the-apps-pages)
    - [Writes](#writes)
    - [Keyring's Routes](#keyrings-routes)
- [Flashed Statuses and Alerts](#flashed-statuses-and-alerts)
- [Keyring Versions](#keyring-versions)
- [What Doesn't Work Headless](#what-doesnt-work-headless)

## The Layout

The headless kits use Keyring's "one origin" layout. The frontend's server is the only thing the browser talks to, and it passes everything under `/backend` on to Laravel:

| The Browser Asks For | Served By |
|---|---|
| `https://example.com/dashboard` | the frontend, its `dashboard` page |
| `https://example.com/login` | the frontend, its `login` page |
| `https://example.com/backend/dashboard` | Laravel, `/dashboard`, as JSON |
| `https://example.com/backend/login` | Laravel, `/login`, as JSON |
| `https://example.com/backend/api/me` | Laravel, `/api/me` |

The proxy strips `/backend` and sets `X-Forwarded-For` (the address it saw, never one the browser sent), `X-Forwarded-Host`, `X-Forwarded-Proto` and `X-Forwarded-Prefix: /backend`. Keyring's guide has a Nitro example. Never pass the frontend's own paths, such as `/login` or `/reset-password/{token}`, on to Laravel: in headless mode Laravel answers a page visit with a `404`.

Every request is same-origin, so there's no CORS, `SESSION_DOMAIN` stays empty, and passkeys need no settings: the relying party is `APP_URL`'s host, which is the frontend's.

## Environment Variables

A headless kit's `.env.example` sets these on top of the app's own:

| Variable | Inertia | Headless | |
|---|---|---|---|
| `APP_FRONTEND` | `inertia` (the default) | `headless` | Picks the mode. Anything but `headless` is Inertia. |
| `APP_URL` | `http://localhost:8000` | the frontend's address, such as `http://localhost:3000` | Emailed links and the passkey relying party come from it, so on one origin it's the frontend's. |
| `FRONTEND_URL` | unused | defaults to `APP_URL` | Where the frontend's pages are: `home`, `enrollment_url` and `password_change_url` start with it, and so do emailed links. Only set it when it isn't `APP_URL`. |
| `TRUSTED_PROXIES` | unset: none | defaults to `127.0.0.1,::1` | The frontend's server, which Laravel believes about the browser's address, host, scheme and prefix. Set it to the server's address when the frontend runs on another machine. |
| `SESSION_DOMAIN` | `null` | `null` | Leave it empty on one origin. |
| `SESSION_SECURE_COOKIE` | | `false` over plain HTTP, `true` in production | Safari refuses a `Secure` cookie from `http://localhost`. |

Nothing else changes. In particular, there's no Sanctum: see [Calling Laravel](#calling-laravel).

## What Headless Mode Changes

`APP_FRONTEND=headless` sets:

| Setting | Inertia | Headless |
|---|---|---|
| `keyring.pages` | `true` | `false` |
| `keyring.home` | `/dashboard` | `{FRONTEND_URL}/dashboard` |
| `keyring.enrollment_url` | `/settings/security` | `{FRONTEND_URL}/settings/security` |
| `keyring.password_change_url` | `/settings/security` | `{FRONTEND_URL}/settings/security` |
| `app.trusted_proxies` | `TRUSTED_PROXIES` | `TRUSTED_PROXIES`, or `127.0.0.1,::1` |
| Emailed links | start at `APP_URL` | start at `FRONTEND_URL` (`Keyring::linkRootUsing()`) |
| `/.well-known/passkey-endpoints` | Laravel's security page | `{FRONTEND_URL}/settings/security` |

And Laravel stops rendering pages. The app's pages and Keyring's answer JSON requests with `{"page": ..., "props": ...}`, and anything else with a `404`. Flashed statuses and alerts are kept for `GET /api/me` (see [Flashed Statuses and Alerts](#flashed-statuses-and-alerts)).

The frontend's security page has to be at `/settings/security`, the same path as Laravel's. While a user is held, to add a second factor or to choose a new password, Keyring only lets through the Laravel route whose path is the path of `enrollment_url` or `password_change_url`. Laravel's `/settings/security` shares the frontend's path, so the page's JSON gets through. `GET /api/me` is let through as well (`enrollment_except` in `config/keyring.php`, and `App\Http\Middleware\RequirePasswordChange`).

## Calling Laravel

Every request goes to `/backend/...` with:

```
Accept: application/json
X-Requested-With: XMLHttpRequest
```

and the browser's cookies, which a same-origin `fetch()` sends by default. `@keyringjs/keyring`'s `json()` sends both headers. Point it at Laravel with `configureRequests({ baseUrl: '/backend' })`.

All of these routes, the app's and Keyring's, are `web` routes: the session, CSRF protection and Keyring's session middleware run on every one. That's why there's no Sanctum. It's only needed for routes in the `api` group, and there are none.

**CSRF.** Laravel checks every write (`POST`, `PUT`, `PATCH`, `DELETE`). A browser's own `fetch()` on one origin sends `Sec-Fetch-Site: same-origin`, which passes on its own. The `XSRF-TOKEN` cookie's value sent back as `X-XSRF-TOKEN` passes too, which is what `json()` and axios do, and what a request from the frontend's server needs if it ever writes. Every response from Laravel sets the cookie, so `GET /backend/api/me` is enough to get one. A write with neither gets a `419`.

**On the server.** A page rendered on the frontend's server calls Laravel directly, not through `/backend`. Pass on the browser's `Cookie`, `User-Agent` and `Accept-Language`, set the same `X-Forwarded-*` headers the proxy sets, and hand any `Set-Cookie` from Laravel back to the browser. Keyring's guide explains why each one matters. Only read on the server (`/api/me`, the pages): send sign ins and other writes from the browser, so Keyring's rate limits and risk signals see the user's own address.

## Answers Every Route Can Give

| Status | Body | What It Means | What to Do |
|---|---|---|---|
| `401` | `{"message": "Unauthenticated."}` | Not signed in. | Go to the login page, keeping where the user was in `?redirect=`. |
| `401` | `{"status": "signed-out", "message": "..."}` | Keyring ended the session (revoked, timed out, signed out elsewhere). | The same. |
| `403` | `{"status": "enroll-first", "message": "...", "redirect": "{FRONTEND_URL}/settings/security"}` | The account needs a second factor first. | Go to `/settings/security`. |
| `403` | `{"status": "change-password", "message": "...", "redirect": "{FRONTEND_URL}/settings/security"}` | The account has to choose a new password first. | Go to `/settings/security`. |
| `419` | `{"message": "CSRF token mismatch."}` | A write without a same-origin `fetch()` or the token. | Fetch the token and retry. |
| `422` | `{"message": "...", "errors": {"field": ["..."]}}` | Validation failed. | Show the errors on the form. |
| `423` | `{"message": "...", "redirect": "https://example.com/backend/confirm"}` | The route needs a recent verification (step-up). | Go to the frontend's confirm page with `?redirect=` set to the current page, and come back once confirming answers `authenticated`. |

An unverified address never gets a signed-in session (Keyring signs it out), so `verified` routes answer it with the `401`.

URLs in Keyring's answers, such as the `423`'s `redirect`, are built from the forwarded headers, so they're Laravel's (`/backend/...`). `home`, `enrollment_url` and `password_change_url` are the frontend's. Go by the page you know each status means, not by the URL.

## Endpoints

Paths are Laravel's: the browser adds `/backend`.

### GET /api/me

The props every Inertia page gets as shared props, for the frontend's layout. Guests get it too, with `auth.user` null, so the sign-in pages can show the flashed status and the demo location picker. It's let through while the user is held on the security page.

```json
{
  "name": "Keyring Example",
  "auth": {
    "user": {
      "id": 1,
      "name": "Taylor",
      "email": "taylor@example.com",
      "email_verified_at": "2026-11-26T19:16:15.000000Z",
      "created_at": "2026-11-26T19:16:15.000000Z",
      "updated_at": "2026-11-26T19:16:15.000000Z"
    }
  },
  "status": null,
  "statusMessage": null,
  "keyringAlerts": [],
  "replaceRecoveryCodes": false,
  "demoLocation": null,
  "sidebarOpen": true
}
```

| Key | |
|---|---|
| `name` | `APP_NAME`. |
| `auth.user` | The signed-in user, or `null`. |
| `status`, `statusMessage` | A status Keyring flashed and never sent in a body, such as `sign-in-to-verify`, and its message. Comes back once. |
| `keyringAlerts` | "Was this you?" alerts from signing in: `[{"type": "second_factor_failed", "factor": "totp", "at": "2026-...", "ip": "203.0.113.7"}]`, with the types in `keyring.security_log.alerts`. Comes back once. |
| `replaceRecoveryCodes` | A recovery code has been used: time to make a new set. |
| `demoLocation` | With `KEYRING_LOCATOR=demo` only, otherwise `null`: `{"current": "london", "places": {"london": {"city": "London", "country": "GB"}, "paris": ..., "new-york": ..., "tokyo": ...}}`. |
| `sidebarOpen` | From the `sidebar_state` cookie, which the frontend sets itself. |

### The App's Pages

A JSON request for one of the app's pages, one that isn't an Inertia visit, gets its name and props, the same props the Inertia page gets:

```json
{ "page": "dashboard", "props": { ... } }
```

**`GET /`**, page `welcome`. Anyone.

```json
{
  "page": "welcome",
  "props": {
    "demoAccounts": {
      "password": "password",
      "totpSecret": "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
      "recoveryCode": "demo-code-aaaa-aaaa-aaaa-aaaa-aa",
      "totpQr": "<svg ...>...</svg>"
    }
  }
}
```

**`GET /dashboard`**, page `dashboard`. Signed in, verified, with a second factor.

```json
{
  "page": "dashboard",
  "props": {
    "demoSettings": {
      "locator": null,
      "breachCheck": { "signIns": false, "newPasswords": false },
      "emailPreviews": false
    }
  }
}
```

`locator` is `null`, `"demo"`, `"cloudflare"` or `"other"`. `emailPreviews` is true while running locally, when Laravel serves the `/emails` gallery.

**`GET /settings/profile`**, page `settings/profile`. Signed in, with a second factor.

```json
{
  "page": "settings/profile",
  "props": {
    "mustVerifyEmail": true,
    "pendingEmail": {
      "email": "new@example.com",
      "confirmed": false,
      "needsCurrentConfirmation": true,
      "expiresAt": "2026-11-27T19:16:15+00:00"
    }
  }
}
```

`pendingEmail` is `null` without an email change waiting. Start one with Keyring's `POST /user/email`, and cancel it with `DELETE /user/email`.

**`GET /settings/security`**, page `settings/security`. Signed in and verified, and a verification in the last 15 minutes (`423` otherwise). Reachable while held.

```json
{
  "page": "settings/security",
  "props": {
    "authenticators": [
      { "factor": "totp", "id": "01m8...", "name": "1Password", "createdAt": "2026-...", "lastUsedAt": null, "isDefault": false },
      { "factor": "recovery", "id": "01m8...", "name": "Recovery codes", "createdAt": "2026-...", "lastUsedAt": null, "remaining": 10, "replace": false, "isDefault": false }
    ],
    "enrollable": ["passkey", "security-key", "totp", "email-code", "recovery"],
    "devices": [
      { "id": "...", "name": null, "description": "Firefox on macOS", "ip": "203.0.113.7", "location": null, "lastActiveAt": "2026-...", "trusted": true, "current": true, "sessions": 1 }
    ],
    "sessions": [
      { "id": "<64 hex characters>", "name": "Firefox on macOS", "ip": "203.0.113.7", "device": "...", "remembered": false, "signedInAt": "2026-...", "lastActiveAt": "2026-...", "expiresAt": "2026-...", "current": true }
    ],
    "activity": [
      { "id": 1, "type": "signed_in", "severity": "info", "factor": null, "meta": { "factors": ["password", "totp"] }, "device": "Firefox on macOS", "ip": "203.0.113.7", "at": "2026-..." }
    ],
    "assurance": "AAL2",
    "hasSecondFactor": true,
    "mustChangePassword": false
  }
}
```

Each authenticator is what its factor's `present()` gives, plus `isDefault`: passkeys and security keys add their own keys, and recovery codes add `remaining` and `replace`. `sessions[].id` is the handle for `DELETE /user/sessions/{id}`, never the session's own ID. `activity[].meta` only has `factors`, `name`, `count`, `remaining`, `reason`, `reasons` and `resource`, when the entry has them. `assurance` is `AAL1`, `AAL2` or `AAL3`. Keyring has `GET /user/devices` and `GET /user/sessions` too, for refreshing those lists after a change without reloading the page, but no route lists sign-in methods or activity: reload the page for those.

**`GET /settings/appearance`** stays an Inertia page with no props. A headless frontend keeps its own.

### Writes

**`PATCH /settings/profile`**, signed in, with a second factor. Body `{"name": "Taylor"}`.

```json
{ "status": "profile-updated", "message": "Profile updated." }
```

A bad name is a `422` on `name`. The email address only changes through Keyring's `POST /user/email`.

**`DELETE /settings/profile`**, signed in, verified, with a verification in the last 15 minutes (`423` otherwise). Deletes the account and its sign-in methods, devices and sessions, and signs out. Answers `204`. Go to the front page, and clear anything the frontend kept.

**`POST /demo-location`**, anyone, with `KEYRING_LOCATOR=demo` (a `404` otherwise). Body `{"place": "tokyo"}`, one of `london`, `paris`, `new-york` and `tokyo`. Answers `204` and sets the `demo_location` cookie, which the next sign in is located by.

### Keyring's Routes

Keyring's routes have no prefix here: `/login`, `/login/challenge`, `/confirm`, `/user/password` and so on, as in Keyring's [route list](https://github.com/entity/keyring/blob/main/docs/sign-in-flow.md#routes). Every one answers JSON. Its pages answer with `{"page", "props"}` like the app's, and a page visit gets a `404`:

| Page | Path | The Frontend's Route |
|---|---|---|
| `login` | `/login` | `/login` |
| `register` | `/register` | `/register` |
| `forgot-password` | `/forgot-password` | `/forgot-password` |
| `reset-password` | `/reset-password/{token}` | `/reset-password/{token}`, emailed |
| `verify-email` | `/email/verify` | `/email/verify` |
| `email-verification` | `/email/verify/{id}/{hash}` | `/email/verify/{id}/{hash}`, emailed |
| `email-change` | `/email-changes/{change}/{confirm,revert}/{token}` | the same, emailed |
| `device-report` | `/devices/{device}/report` | the same, emailed |
| `challenge` | `/login/challenge/{factor?}` | `/login/challenge` |
| `confirm` | `/confirm/{factor?}` | `/confirm` |

The pages emailed links open have to be at exactly those paths on the frontend: emailed links start at `FRONTEND_URL` and keep Keyring's paths. Send them with the headers Keyring's guide lists (`Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Frame-Options: DENY`), and load them in the browser, not on the server.

Signing in answers `{"status": "authenticated", "redirect": "{FRONTEND_URL}/dashboard"}`, or a `202` `challenge` when another factor is needed. Keyring's `guest` routes, such as `/login`, redirect a signed-in request instead of answering it, so check `GET /api/me` before showing them.

## Flashed Statuses and Alerts

Keyring answers JSON requests with their status in the body, so most of what an Inertia page reads from the session comes back in the response itself: `password-updated`, `device-revoked`, `email-change-requested`, new recovery codes, and the rest. Two things still only go to the session:

- **"Was this you?" alerts.** Signing in flashes `keyring.alerts`, even when it answers JSON.
- **A few statuses.** `sign-in-to-verify`, when an emailed verification link is opened signed out: the JSON client only gets the `401`.

Flash data only lasts for one more request, and a headless frontend makes several at once, so in headless mode `App\Http\Middleware\KeepFlashForHeadless` keeps both in the session until `GET /api/me` hands them over, as `status`, `statusMessage` and `keyringAlerts`. They come back once: the next call has `null` and `[]` again. Show them as the Inertia app does, the status as a notice and the alerts as the dashboard's "Was this you?" banner.

The Inertia app's toast after saving the profile is flashed with `Inertia::flash()`. A JSON request gets that message in the body instead.

## Keyring Versions

This app is on Keyring 0.3. Headless frontends are new in the release after it: the `pages` option, Keyring's pages as JSON, and `page` in its answers (such as `"page": "confirm"` on the `423`). Until the app is on that release:

- `pages` is set, but 0.3 doesn't read it. `KeyringServiceProvider` does the same thing itself in headless mode: it renders every Keyring page with `App\Http\Responses\PageResponse`, which answers JSON with `{"page", "props"}` and anything else with a `404`. Remove that once Keyring renders them itself.
- Keyring's answers carry no `page`. Go by `status` and HTTP status instead: `202` `challenge` is the challenge page, `423` is the confirm page, `401` is the login page.
- A sign in that ran out of code guesses is redirected rather than answered with a `422`, and `fetch()` loses the error when it follows the redirect.
- Verifying an email address redirects rather than answering `email-verified`.

## What Doesn't Work Headless

- **Coming back after signing in or confirming.** Keyring only remembers pages Laravel served. Keep the page the user was going to in the frontend, in `?redirect=`, and only follow a path that starts with a single `/`.
- **`/settings/appearance`, the `/emails` gallery and `php artisan example:links`.** These are Laravel's pages or redirect to them. The frontend has its own appearance page, and the gallery is at Laravel's address while running locally.
- **Bearer tokens and mobile apps.** Keyring signs in session guards only.
