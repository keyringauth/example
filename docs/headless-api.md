# Headless API

The same Laravel app serves two kinds of starter kit:

- `inertia-react`: the React app in `resources/js`, which Laravel serves. This is the default.
- Headless kits, the TanStack Start kit and the Nuxt kit: a frontend Laravel doesn't serve, calling Laravel with `fetch` and the browser's session cookie.

This page is what the headless kits are built from: how to switch the backend over, how to call it, and every endpoint with its JSON. Keyring's own guide to this setup is [Headless Frontends](https://github.com/keyringphp/keyring/blob/main/docs/headless.md). Read its [One Origin](https://github.com/keyringphp/keyring/blob/main/docs/headless.md#one-origin), [Pages as JSON](https://github.com/keyringphp/keyring/blob/main/docs/headless.md#pages-as-json) and [Where Each Answer Goes](https://github.com/keyringphp/keyring/blob/main/docs/headless.md#where-each-answer-goes) sections alongside this one.

- [Requirements](#requirements)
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
- [Statuses and Alerts](#statuses-and-alerts)
- [A Frontend Under a Path](#a-frontend-under-a-path)
- [What Doesn't Work Headless](#what-doesnt-work-headless)

## Requirements

Headless mode needs Keyring 0.4 or later (`keyring/keyring`), and the headless kits need `@keyringjs/keyring` 0.2 or later. Neither is released yet: until they are, `composer.json` stays on Keyring `^0.3`, which runs the Inertia app but not headless mode, and the kits are built against Keyring's development branch. From 0.4 Keyring has what the kits use:

- the `pages` option, and its pages answered as JSON with `{"page", "props"}`;
- `page` in the answers that send the browser to one of its pages, such as the `423`'s `"page": "confirm"`;
- the `password_change_except` option, like `enrollment_except`;
- the `alerts` of a sign in in the answer that completes it;
- a `422` naming the login page when a sign in has run out, and a JSON `email-verified` answer from the verification link;
- a `401` with the `sign-in-to-verify` status for a verification link opened signed out.

`@keyringjs/keyring` 0.2 has the headless entry points (`react-headless`, `vue-headless`, `headless`) and `configureRequests()`.

## The Layout

The headless kits use Keyring's "one origin" layout. The frontend's server is the only thing the browser talks to, and it passes everything under `/backend` on to Laravel:

| The Browser Asks For                                | Served By                                 |
| --------------------------------------------------- | ----------------------------------------- |
| `https://example.com/dashboard`                     | the frontend, its `dashboard` page        |
| `https://example.com/login`                         | the frontend, its `login` page            |
| `https://example.com/backend/dashboard`             | Laravel, `/dashboard`, as JSON            |
| `https://example.com/backend/login`                 | Laravel, `/login`, as JSON                |
| `https://example.com/backend/api/me`                | Laravel, `/api/me`                        |
| `https://example.com/.well-known/passkey-endpoints` | Laravel, `/.well-known/passkey-endpoints` |

The proxy strips `/backend` and sets `X-Forwarded-For` (the address it saw, never one the browser sent), `X-Forwarded-Host` (the browser's `Host`, port included, such as `localhost:3000`), `X-Forwarded-Proto` and `X-Forwarded-Prefix: /backend`. Laravel believes those four from the proxy and nothing else: `X-Forwarded-Prefix` only when it's one plain path: segments of letters, digits, `.`, `_`, `~` and `-`, each after a single `/`, with no `.` or `..` segment (anything else, or more than one value, is ignored, and the Inertia app never believes it), and `X-Forwarded-Port` is ignored, so a frontend on a port other than 80 or 443 needs the port in `X-Forwarded-Host`, or the URLs in Keyring's answers leave it out. Keyring's guide has a Nitro example. h3's `proxyRequest()` passes on every header the browser sent, its own `X-Forwarded-For` included, so drop those before setting the four, as the kits' proxies do. Never pass the frontend's own paths, such as `/login` or `/reset-password/{token}`, on to Laravel: in headless mode Laravel answers a page visit with a `404`.

One path outside `/backend` goes to Laravel too: `/.well-known/passkey-endpoints`, where password managers look up the page for adding and managing passkeys. Pass it on as it is, without stripping or adding anything. Laravel answers it with the frontend's security page, `{FRONTEND_URL}/settings/security`. It's a well-known URL, so it stays at the origin's root even when the frontend is [under a path](#a-frontend-under-a-path).

Every request is same-origin, so there's no CORS: `config/cors.php` allows no other origin, so no other site can read `/api/me` or any other answer with the user's cookies. `SESSION_DOMAIN` stays empty, and passkeys need no settings: the relying party is `APP_URL`'s host, which is the frontend's.

## Environment Variables

A headless kit's `.env.example` sets these on top of the app's own:

| Variable                | Inertia                 | Headless                                                |                                                                                                                                                                                                                                               |
| ----------------------- | ----------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_FRONTEND`          | `inertia` (the default) | `headless`                                              | Picks the mode. Anything but `headless` is Inertia.                                                                                                                                                                                           |
| `APP_URL`               | `http://localhost:8000` | the frontend's address, such as `http://localhost:3000` | Emailed links and the passkey relying party come from it, so on one origin it's the frontend's.                                                                                                                                               |
| `FRONTEND_URL`          | unused                  | defaults to `APP_URL`                                   | Where the frontend's pages are: `home`, `enrollment_url` and `password_change_url` start with it, and so do emailed links. Only set it when it isn't `APP_URL`. It may have a path (see [A Frontend Under a Path](#a-frontend-under-a-path)). |
| `TRUSTED_PROXIES`       | unset: none             | defaults to `127.0.0.1,::1`                             | The frontend's server, which Laravel believes about the browser's address, host, scheme and prefix. Set it to the server's address when the frontend runs on another machine.                                                                 |
| `SESSION_DOMAIN`        | `null`                  | `null`                                                  | Leave it empty on one origin.                                                                                                                                                                                                                 |
| `SESSION_SECURE_COOKIE` |                         | `false` over plain HTTP, `true` in production           | Safari refuses a `Secure` cookie from `http://localhost`.                                                                                                                                                                                     |

Left at its default, `TRUSTED_PROXIES` trusts anything on loopback that forwards requests to Laravel, not only the frontend's server: anything else running on the same machine can set the forwarded headers too. The default is there because the frontend's server reaches Laravel over loopback on the same host, and Laravel has to believe it about the browser's host and address. So make Laravel's port reachable by the frontend's server only (listen on `127.0.0.1`, and keep it off the network), or pin `TRUSTED_PROXIES` to the address the frontend's server connects from. An empty value counts as unset, for `FRONTEND_URL` and `TRUSTED_PROXIES` both, and spaces around the commas are fine.

Laravel only answers for `APP_URL`'s host and `FRONTEND_URL`'s (`app/Http/Middleware/TrustHosts.php`, run after `TrustProxies` in `bootstrap/app.php`), as the frontend's server passes it on in `X-Forwarded-Host`; the `Host` header that server sends, Laravel's own address, doesn't count, and neither does `X-Forwarded-Host` from an untrusted address. A request for any other host is refused with a `400`, so no link Laravel builds can follow a made-up `Host`. Both have to be full URLs: one without a host, such as `example.com`, makes every request fail rather than trusting every host. The health check at `/up` answers at any host. Laravel skips the host check when `APP_ENV` is `local`, and in the PHP tests.

Nothing else changes. In particular, there's no Sanctum: see [Calling Laravel](#calling-laravel).

## What Headless Mode Changes

`APP_FRONTEND=headless` sets:

| Setting                          | Inertia                          | Headless                                             |
| -------------------------------- | -------------------------------- | ---------------------------------------------------- |
| `keyring.pages`                  | `true`                           | `false`                                              |
| `keyring.home`                   | `/dashboard`                     | `{FRONTEND_URL}/dashboard`                           |
| `keyring.enrollment_url`         | `/settings/security`             | `{FRONTEND_URL}/settings/security`                   |
| `keyring.password_change_url`    | `/settings/security`             | `{FRONTEND_URL}/settings/security`                   |
| `keyring.enrollment_except`      | `home`, `well-known.passkeys`    | the same, plus `security.edit` and `api.me`          |
| `keyring.password_change_except` | none                             | `security.edit` and `api.me`                         |
| `app.trusted_proxies`            | `TRUSTED_PROXIES`                | `TRUSTED_PROXIES`, or `127.0.0.1,::1`                |
| Emailed links                    | start at `APP_URL`               | start at `FRONTEND_URL` (`Keyring::linkRootUsing()`) |
| `/.well-known/passkey-endpoints` | Laravel's security page          | `{FRONTEND_URL}/settings/security`                   |
| `GET /settings`                  | redirects to `/settings/profile` | `404`: the frontend sends `/settings` on itself      |

And Laravel stops rendering pages. The app's pages and Keyring's answer JSON requests with `{"page": ..., "props": ...}`. A request that isn't JSON is still sent on first where anyone would be: a guest's gets a `302` to `/login`, and a held user's a `302` to `{FRONTEND_URL}/settings/security`. Any other request that isn't JSON, an Inertia visit included, gets a `404`.

While a user is held, to add a second factor or to choose a new password, Keyring only lets through its own routes it needs for that, the routes listed in `enrollment_except` or `password_change_except`, and the route whose path is the path of `enrollment_url` or `password_change_url`. In headless mode those URLs are the frontend's, so the frontend's security page has to be at `{FRONTEND_URL}/settings/security`, where Keyring sends the user. The JSON that page loads from Laravel is let through by its route name, `security.edit`, along with `GET /api/me`. Both only read, and the security page is the one an Inertia user is held on anyway. Nothing else of the app's is let through during a password hold: Keyring warns that anything listed stays open to whoever has the compromised password.

## Calling Laravel

Every request goes to `/backend/...` with:

```
Accept: application/json
X-Requested-With: XMLHttpRequest
```

and the browser's cookies, which a same-origin `fetch()` sends by default. In `@keyringjs/keyring` 0.2, `json()` sends both headers. Point it at Laravel, in the browser, with ``configureRequests({ baseUrl: `${window.location.origin}/backend` })``: `baseUrl` has to be a full URL, and `'/backend'` on its own throws.

All of these routes, the app's and Keyring's, are `web` routes: the session, CSRF protection and Keyring's session middleware run on every one. That's why there's no Sanctum. It's only needed for routes in the `api` group, and there are none.

**CSRF.** Laravel checks every write (`POST`, `PUT`, `PATCH`, `DELETE`). A browser's own `fetch()` on one origin sends `Sec-Fetch-Site: same-origin`, which passes on its own. The `XSRF-TOKEN` cookie's value sent back as `X-XSRF-TOKEN` passes too, which is what `json()` and axios do, and what a request from the frontend's server needs if it ever writes. Every response from Laravel sets the cookie, so `GET /backend/api/me` is enough to get one. A write with neither gets a `419`.

**On the server.** A page rendered on the frontend's server calls Laravel directly, not through `/backend`. Pass on the browser's `Cookie`, `User-Agent` and `Accept-Language`, set the same `X-Forwarded-*` headers the proxy sets, and hand any `Set-Cookie` from Laravel back to the browser. Keyring's guide explains why each one matters. Only read on the server (`/api/me`, the pages): send sign ins and other writes from the browser, so Keyring's rate limits and risk signals see the user's own address.

**Caching.** `/api/me` and every page's JSON, the app's and Keyring's, are sent with `Cache-Control: no-store, private`. Don't cache a page the frontend rendered with them either, in the frontend's own route rules or in a CDN: it would show the next visitor the first one's account.

## Answers Every Route Can Give

| Status | Body                                                                                              | What It Means                                                                                                | What to Do                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `401`  | `{"message": "Unauthenticated."}`                                                                 | Not signed in.                                                                                               | Go to the login page, keeping where the user was in `?redirect=`.                                                                   |
| `401`  | `{"status": "signed-out", "message": "...", "page": "login", "redirect": "..."}`                  | Keyring ended the session (revoked, timed out, signed out elsewhere).                                        | The same.                                                                                                                           |
| `403`  | `{"status": "enroll-first", "message": "...", "redirect": "{FRONTEND_URL}/settings/security"}`    | The account needs a second factor first.                                                                     | Go to `/settings/security`.                                                                                                         |
| `403`  | `{"status": "change-password", "message": "...", "redirect": "{FRONTEND_URL}/settings/security"}` | The account has to choose a new password first.                                                              | Go to `/settings/security`.                                                                                                         |
| `403`  | `{"message": "Your email address is not verified."}`                                              | Only with `KEYRING_REVEAL_TAKEN=true`: a signed-in user whose address isn't verified, on a `verified` route. | Go to the `verify-email` page.                                                                                                      |
| `419`  | `{"message": "CSRF token mismatch."}`                                                             | A write without a same-origin `fetch()` or the token.                                                        | Fetch the token and retry.                                                                                                          |
| `422`  | `{"message": "...", "errors": {"field": ["..."]}}`                                                | Validation failed.                                                                                           | Show the errors on the form.                                                                                                        |
| `423`  | `{"message": "...", "page": "confirm", "redirect": "https://example.com/backend/confirm"}`        | The route needs a recent verification (step-up).                                                             | Go to the frontend's confirm page with `?redirect=` set to the current page, and come back once confirming answers `authenticated`. |

By default registration hides who has an account, and an unverified address never gets a signed-in session (Keyring signs it in only once the address is verified), so a `verified` route answers it with the first `401`. With `KEYRING_REVEAL_TAKEN=true`, new users are signed in before they verify, and a `verified` route answers them with the `403` above instead.

URLs in Keyring's answers, such as the `423`'s `redirect`, are built from the forwarded headers, so they're Laravel's (`/backend/...`). `home`, `enrollment_url` and `password_change_url` are the frontend's. Go by `page` when there is one, then by the status, never by the URL.

## Endpoints

Paths are Laravel's: the browser adds `/backend`.

### GET /api/me

The props every Inertia page gets as shared props, for the frontend's layout. Guests get it too, with `auth.user` null. It's let through while the user is held, to add a second factor or to change their password. It never has the flashed status or alerts: see [Statuses and Alerts](#statuses-and-alerts).

When Keyring ends the session (revoked, timed out, signed out elsewhere), the next call answers the `401` `signed-out` from [Answers Every Route Can Give](#answers-every-route-can-give) once, and the ones after it `200` as a guest. A layout loader that calls `/api/me` has to handle that `401` too: treat it as signed out, and send the user to the login page with its message if they were on a page that needs a session.

```json
{
    "name": "Laravel",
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
    "replaceRecoveryCodes": false,
    "sidebarOpen": true
}
```

| Key                    |                                                                  |
| ---------------------- | ---------------------------------------------------------------- |
| `name`                 | `APP_NAME`.                                                      |
| `auth.user`            | The signed-in user, or `null`.                                   |
| `replaceRecoveryCodes` | A recovery code has been used: time to make a new set.           |
| `sidebarOpen`          | From the `sidebar_state` cookie, which the frontend sets itself. |

<!-- @monorepo-only:start -->

In this repository, with the demo, there's also `demoLocation`: `null` unless `KEYRING_LOCATOR=demo`, and then `{"current": "london", "places": {"london": {"city": "London", "country": "GB"}, "paris": ..., "new-york": ..., "tokyo": ...}}`, for the login page's location picker.

<!-- @monorepo-only:end -->

### The App's Pages

A JSON request for one of the app's pages, one that isn't an Inertia visit, gets its name and props, the same props the Inertia page gets:

```json
{ "page": "dashboard", "props": { ... } }
```

`props` is always an object, `{}` when the page has none.

**`GET /`**, page `welcome`. Anyone. No props.

**`GET /dashboard`**, page `dashboard`. Signed in, verified, with a second factor. No props.

<!-- @monorepo-only:start -->

In this repository the demo adds props to both. The welcome page has `demoAccounts`:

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

And the dashboard has `demoSettings`:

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

<!-- @monorepo-only:end -->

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
            {
                "factor": "totp",
                "id": "01m8...",
                "name": "1Password",
                "createdAt": "2026-...",
                "lastUsedAt": null,
                "isDefault": false,
                "frozen": false
            },
            {
                "factor": "recovery",
                "id": "01m8...",
                "name": "Recovery codes",
                "createdAt": "2026-...",
                "lastUsedAt": null,
                "remaining": 10,
                "replace": false,
                "isDefault": false,
                "frozen": false
            }
        ],
        "enrollable": ["passkey", "security-key", "totp", "recovery"],
        "passwordToAdd": [],
        "frozen": null,
        "devices": [
            {
                "id": "...",
                "name": null,
                "description": "Firefox on macOS",
                "ip": "203.0.113.7",
                "location": null,
                "lastActiveAt": "2026-...",
                "trusted": true,
                "current": true,
                "sessions": 1
            }
        ],
        "sessions": [
            {
                "id": "<64 hex characters>",
                "name": "Firefox on macOS",
                "ip": "203.0.113.7",
                "device": "...",
                "remembered": false,
                "signedInAt": "2026-...",
                "lastActiveAt": "2026-...",
                "expiresAt": "2026-...",
                "current": true
            }
        ],
        "activity": [
            {
                "id": "01m8...",
                "type": "signed_in",
                "severity": "info",
                "factor": null,
                "meta": { "factors": ["password", "totp"] },
                "device": "Firefox on macOS",
                "ip": "203.0.113.7",
                "at": "2026-..."
            }
        ],
        "assurance": "AAL2",
        "hasSecondFactor": true,
        "mustChangePassword": false
    }
}
```

Each authenticator is what its factor's `present()` gives, plus `isDefault` and `frozen`: passkeys and security keys add their own keys, and recovery codes add `remaining` and `replace`. `sessions[].id` is the handle for `DELETE /user/sessions/{id}`, never the session's own ID. `activity[].id` is a ULID string. `activity[].meta` only has `factors`, `name`, `count`, `remaining`, `reason`, `reasons` and `resource`, when the entry has them, and an entry with none of them has `"meta": []`, an empty array rather than `{}`. `enrollable` lists the factors the user can add, and `passwordToAdd` the ones of those that take the current password, sent as `password` when beginning: second factors, while the account has a password and no second factor it has had for 7 days (Keyring's [password for a first second factor](https://github.com/keyringphp/keyring/blob/main/docs/authenticators.md#the-password-for-a-first-second-factor)). Ask for it before beginning, and again if beginning answers a `422` on `password`. `frozen` is `null` unless the account's sign-in methods are [frozen](https://github.com/keyringphp/keyring/blob/main/docs/authenticators.md#frozen-sign-in-methods), after a new one was added or one it had a while was removed or replaced. Then it holds the `reason`, `new-authenticator` or `recent-change`, `until`, an ISO 8601 time, and Keyring's `message`, and each authenticator's `frozen` says whether it's one the freeze holds: one the account has had a while, which can't be removed, renamed or, for recovery codes, replaced until then. Keyring refuses those with a `422` on `authenticator` and a `frozen` of its own, whose `skip` lists the factors that can make that change now, sent as `proof` with it. `assurance` is `AAL1`, `AAL2` or `AAL3`. Keyring has `GET /user/devices` and `GET /user/sessions` too, for refreshing those lists after a change without reloading the page, but no route lists sign-in methods or activity: reload the page for those.

<!-- @monorepo-only:start -->

In this repository `enrollable` has `email-code` too, which the demo registers.

<!-- @monorepo-only:end -->

**`GET /settings/appearance`**, page `settings/appearance`. Signed in, verified, with a second factor. No props: the theme is kept in the browser, so the frontend's appearance page only needs this to check the user may see it.

### Writes

**`PATCH /settings/profile`**, signed in, with a second factor. Body `{"name": "Taylor"}`.

```json
{ "status": "profile-updated", "message": "Profile updated." }
```

A bad name is a `422` on `name`. The email address only changes through Keyring's `POST /user/email`.

**`DELETE /settings/profile`**, signed in, verified, with a second factor and a verification in the last 15 minutes (`423` otherwise). Deletes the account and its sign-in methods, devices and sessions, and signs out. Answers `204`. Go to the front page, and clear anything the frontend kept.

<!-- @monorepo-only:start -->

**`POST /demo-location`**, only in this repository. Anyone, with `KEYRING_LOCATOR=demo` (a `404` otherwise). Body `{"place": "tokyo"}`, one of `london`, `paris`, `new-york` and `tokyo`. Answers `204` and sets the `demo_location` cookie, which the next sign in is located by.

<!-- @monorepo-only:end -->

### Keyring's Routes

Keyring's routes have no prefix here: `/login`, `/login/challenge`, `/confirm`, `/user/password` and so on, as in Keyring's [route list](https://github.com/keyringphp/keyring/blob/main/docs/sign-in-flow.md#routes). Every one answers JSON. Its pages answer with `{"page", "props"}` like the app's, with `Cache-Control: no-store, private`, and a page visit gets a `404`:

| Page                 | Path                                               | The Frontend's Route                 |
| -------------------- | -------------------------------------------------- | ------------------------------------ |
| `login`              | `/login`                                           | `/login`                             |
| `register`           | `/register`                                        | `/register`                          |
| `forgot-password`    | `/forgot-password`                                 | `/forgot-password`                   |
| `reset-password`     | `/reset-password/{token}`                          | `/reset-password/{token}`, emailed   |
| `verify-email`       | `/email/verify`                                    | `/email/verify`                      |
| `email-verification` | `/email/verify/{id}/{hash}`                        | `/email/verify/{id}/{hash}`, emailed |
| `email-change`       | `/email-changes/{change}/{confirm,revert}/{token}` | the same, emailed                    |
| `device-report`      | `/devices/{device}/report`                         | the same, emailed                    |
| `challenge`          | `/login/challenge/{factor?}`                       | `/login/challenge`                   |
| `confirm`            | `/confirm/{factor?}`                               | `/confirm`                           |

The pages emailed links open have to be at exactly those paths on the frontend: emailed links start at `FRONTEND_URL` and keep Keyring's paths. Send them with the headers Keyring's guide lists (`Referrer-Policy: no-referrer`, `Cache-Control: no-store`, `X-Frame-Options: DENY`), and load them in the browser, not on the server. Each page loads its props from Laravel with the link's own path and query under `/backend`: a signed link's signature only covers Keyring's path and query, so it holds there, and a bad or expired one is a `403`. The `url` those pages post to is Laravel's path without `/backend`, so put `/backend` in front of it (`configureRequests()` with `/backend` in its `baseUrl` does).

Signing in answers `{"status": "authenticated", "redirect": "{FRONTEND_URL}/dashboard", "alerts": [...]}`, or a `202` `challenge` with `"page": "challenge"` when another factor is needed. A challenge with no sign in waiting, because the frontend's challenge page was opened on its own or the sign in ran out, answers a `422` with `"page": "login"` and the reason on the `email` field, for the `GET` that loads the page and the `POST` that answers it alike. Keyring's `guest` routes, such as `/login`, redirect a signed-in request instead of answering it, so check `GET /api/me` before showing them.

## Statuses and Alerts

Keyring answers every JSON request with its status in the body, so what an Inertia page reads from the session comes back in the response itself: `password-updated`, `device-revoked`, `email-change-requested`, new recovery codes, and the rest. That includes the two that used to only go to the session:

- **"Was this you?" alerts.** The `200` `authenticated` that completes a sign in, after a password, a challenge, a passkey or registering, has them as `alerts`: `[{"type": "second_factor_failed", "factor": "totp", "at": "2026-...", "ip": "203.0.113.7"}]`, with the types in `keyring.security_log.alerts`, or `[]`. Keep them, in a store or the next route's state, and show them once on the page the user goes to, as the Inertia app's dashboard shows its "Was this you?" banner. A step-up confirmation's answer has no `alerts`.
- **`sign-in-to-verify`.** An emailed verification link opened signed out answers `401` with `{"status": "sign-in-to-verify", "message": "...", "page": "login", "redirect": "..."}`. Nothing is flashed for it, so the login page's props have `"status": null` afterwards: keep the message from the `401` and show it on the login page. Signing in then verifies the address.

Keyring still flashes the alerts to the session as well, for apps whose next page reads it, so `/api/me` doesn't return them, or they'd show twice. It returns no status either.

The Inertia app's toast after saving the profile is flashed with `Inertia::flash()`. A JSON request gets that message in the body instead.

## A Frontend Under a Path

`FRONTEND_URL` may have a path of its own, such as `https://example.com/app`, when the frontend's pages are under it. A trailing `/` is dropped. Then:

- `home`, `enrollment_url` and `password_change_url` are `https://example.com/app/dashboard` and `https://example.com/app/settings/security`, and `/.well-known/passkey-endpoints` answers with the security page there. The proxy still passes that one on from the origin's root, `https://example.com/.well-known/passkey-endpoints`, not from under `/app`.
- Emailed links start at `https://example.com/app`, at Keyring's paths: `https://example.com/app/reset-password/{token}`. A signed link is signed over Keyring's path and query, without `/app`, so the frontend leaves `/app` off the path it sends on to Laravel, as it leaves off `/backend`.
- The holds still let the security page's JSON and `/api/me` through, by route name, although Laravel's `/settings/security` isn't the frontend's `/app/settings/security`.

Keep `APP_URL` the origin, `https://example.com`, since the passkey relying party and origin come from it. The proxy's `X-Forwarded-Prefix` is whatever Laravel is under, such as `/app/backend`.

Only put the frontend under a path on an origin you fully control. The session cookie and the CSRF check go by the origin, not the path: anything else on `https://example.com`, such as another app under `/blog`, gets the user's session cookie with its requests to Laravel, and its writes pass as same-origin.

## What Doesn't Work Headless

- **Coming back after signing in, confirming, enrolling or changing a password.** Keyring only remembers pages Laravel served, and its JSON answers have no `continue` to go back to after a hold is lifted. Keep the page the user was going to in the frontend, and only follow a path that starts with a single `/`. For signing in and confirming, `?redirect=` on the login or confirm page does. A hold's `403` sends the user to the security page with no query of its own, so keep that page somewhere that survives the redirect, such as a short-lived cookie, tied to the user and the hold (`enroll-first` or `change-password`), and forget it when the session ends. Go there once a second factor is added, or once `PUT /user/password` answers `password-updated` for a user who was held to change it.
- **`GET /settings`.** It's a `404` in headless mode: the frontend sends its own `/settings` on to its profile page.

<!-- @monorepo-only:start -->

- **The `/emails` gallery and `php artisan example:links`.** These are Laravel's pages or redirect to them. The gallery is at Laravel's address while running locally.

<!-- @monorepo-only:end -->

- **Bearer tokens and mobile apps.** Keyring signs in session guards only.
