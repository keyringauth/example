# Keyring starter kit: TanStack Start

A Laravel starter kit with [Keyring](https://github.com/keyringphp/keyring) for sign in, passkeys, second factors, sessions and security emails, and a [TanStack Start](https://tanstack.com/start) (React 19) frontend that talks to Laravel headless: Laravel renders no pages, and the frontend renders every one from the JSON Laravel and Keyring answer with. It looks and works the same as the Inertia kit.

<!-- @monorepo-only:start -->

This is `kits/tanstack-start` in the monorepo, exported as `keyringphp/starter-tanstack-start` with the backend at its root and this app in `frontend/` (see [The export](#the-export)). It shares its theme (`@keyringjs/theme`) and its components (`@keyringjs/ui-react`) with the Inertia kit.

<!-- @monorepo-only:end -->

This repository is built from [keyringphp/example](https://github.com/keyringphp/example) on every release and is read-only: send issues and pull requests there.

## What's in it

- A welcome page with links to log in and register, and a dashboard to build on.
- Every auth page: log in (with a password, a passkey from the email field's autofill or its own button), register, verify an email address, forgot and reset password, the second step of a sign in, step-up confirmation, and the pages emailed links open.
- Settings: Profile (the name, the email address through Keyring's confirmed change, and deleting the account), Security (sign-in methods, the password, devices and sessions, and recent activity) and Appearance.
- Keyring's emails, and Laravel's verification and password reset emails, in one look.
- Everyone needs a second factor (a passkey, a security key or an authenticator app): until they've added one, every page sends them to Settings → Security, and once they have, on to the page they were going to.

The UI uses the app's name, `APP_NAME` in `.env`.

## Install

```bash
laravel new my-app --using=keyringphp/starter-tanstack-start
cd my-app
composer dev                  # http://localhost:3000
```

Or without the Laravel installer:

```bash
composer create-project keyringphp/starter-tanstack-start my-app
cd my-app
npm install && npm ci --prefix frontend && npm run build
composer dev
```

The kit uses npm: `frontend/` is an npm package of its own, with its own `package-lock.json`, and the root's scripts run its with `npm --prefix frontend`. `laravel new --pnpm`, `--bun` or `--yarn` aren't supported, so leave them off. If installing the frontend fails, so does `laravel new`.

Either way you get a `.env` with an app key and a migrated SQLite database. `php artisan db:seed` adds a test user, `test@example.com` with the password `password`, who is asked to add a second factor at their first sign in.

Open the app at `http://localhost:3000`, the frontend's address. `composer dev` runs Laravel's server on `127.0.0.1:8000`, its queue worker and its log, and the frontend's dev server on `localhost:3000`, which passes everything under `/backend` on to Laravel. Both run on this machine, and Laravel believes the frontend's forwarded headers from loopback only. To use other ports, set `SERVER_PORT` (Laravel's), `FRONTEND_PORT` and `LARAVEL_URL` (`http://127.0.0.1:<SERVER_PORT>`) when you run it, and `APP_URL` in `.env` to the frontend's address. Each server keeps to its port: when something else is already on `8000` (or `SERVER_PORT`), Laravel's stops with "Failed to listen", rather than moving to `8001` while the frontend still passes `/backend` on to `8000`, where another app would answer. Free the port, or pick others.

`APP_URL` in `.env` is the frontend's address, `http://localhost:3000`, since Keyring builds the passkey origin and every emailed link from it, and `APP_FRONTEND=headless` turns Laravel's pages off. Open the app as `localhost`, not `127.0.0.1`: passkeys need a secure context, and the relying party is `APP_URL`'s host. To serve it anywhere else, set `APP_URL` (and the frontend's `FRONTEND_URL`) to that address.

## Layout

```
app/, config/, routes/...   # the Laravel backend: its pages answer JSON
docs/headless-api.md        # every endpoint the frontend calls, with its JSON
frontend/                   # the TanStack Start app, an npm package of its own
├── server.mjs              # the production server: npm run build, then npm start
├── vite.config.ts
└── src/
    ├── server.ts           # the server entry: the proxy, then TanStack Start
    ├── server/             # the proxy, its settings, and the server's reads from Laravel
    ├── router.tsx
    ├── routes/             # the pages (file routes), _guest and _app guarding them
    ├── adapter.tsx         # what the shared components link and post through
    ├── lib/router-adapter.tsx  # that, for TanStack Router and Keyring's headless forms
    ├── keyring/            # navigate, notices and alerts, requests, the challenge page,
    │                       # Keyring's helpers (client.ts), factors and wording
    ├── layouts/            # auth, app (sidebar) and settings
    ├── components/         # the app shell, Keyring's settings components, ui/ (shadcn)
    ├── hooks/, lib/, types/
    ├── theme/              # the Tailwind theme and fonts
    └── styles.css
```

`frontend/` has its own `package.json` and `package-lock.json`. The root's `package.json` only runs its scripts: `npm run build`, `npm run dev`, `npm test`, `npm run check` and `npm run types:check` all run in `frontend/`. The Laravel installer runs `npm ci --prefix frontend` itself (the `post-create-project` hook in `composer.json`), before its own `npm install` and `npm run build`.

The backend still has its Inertia mode, which its tests cover (`APP_FRONTEND` set to anything but `headless`), but not the Inertia kit's frontend that mode needs: `resources/views/app.blade.php` is its root view.

The checks:

```bash
npm run check                 # lint and format (Vite+), in frontend/
npm run types:check
npm run build
npm test                      # the proxy, the guards, where answers go, notices
node --test frontend/test/build.test.mjs  # after the build: how the built server starts and what it sends on
composer ci:check             # all of those, then Pint, PHPStan and the PHP tests
```

<!-- @monorepo-only:start -->

## Running it in the monorepo

From the repository's root, once the backend is set up (see the root README's "Running it"):

```bash
npm install
npm run dev:tanstack          # http://localhost:3765
```

That runs Laravel's server on `127.0.0.1:8765` with `APP_FRONTEND=headless` and `APP_URL=http://localhost:3765` (over whatever `.env` says), its queue worker and its log, and this app's dev server on `localhost:3765` (`scripts/dev.mjs`). `FRONTEND_PORT` and `LARAVEL_PORT` change the ports. The Inertia app's `composer dev` is left as it is, and the two can run side by side. They share one database and, since cookies don't keep ports apart, one session cookie on `localhost`: signing in or out in one signs you in or out in the other.

Emails go to `storage/logs/laravel.log`, which the command shows as it's written.

The checks, from `kits/tanstack-start`:

```bash
npm run types:check
npm run build
npm test                      # this kit's tests, and packages/ui-react's
node --test test/build.test.mjs  # after the build: how the built server starts and what it sends on
```

Lint and format run from the root, with `npm run check`. CI runs all three in the monorepo job, then exports the kit and runs the export's checks (see [The export](#the-export)). The browser tests run against this kit with `npm run test:browser:tanstack` (see the root README's "Browser tests").

### Shared components

Everything that looks the same in both kits is written once, in `packages/ui-react`: the primitives, the sidebar and its nav, the breadcrumbs, the layouts (app, auth and settings), the text link, the appearance tabs and Keyring's settings components (sign-in methods, change password, recovery codes, devices, sessions, activity). The ones that link, post or read the page's props do it through `@keyringjs/ui-react/adapter`, which each app provides once:

| From the adapter        | The Inertia app       | This app (`src/lib/router-adapter.tsx`)                                                                                                                                                                                                                                        |
| ----------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Link`                  | Inertia's `Link`      | an anchor that navigates with TanStack Router, and with `as="button"`, a button that sends its method to Laravel (`/logout` signs out)                                                                                                                                         |
| `Form`                  | Inertia's `Form`      | a form that posts the fields it holds when it's sent with Keyring's headless `useForm()`, which goes where the answer says. A failure that's no field's and goes nowhere, such as a `429`, is a toast, and the render props' `error`                                           |
| `usePage()`             | Inertia's `usePage()` | `{ url, props }`: the location, and `/api/me` with the `status` and `statusMessage` flashed to the page, until the user goes to another                                                                                                                                        |
| `router`                | Inertia's `router`    | `visit()` with the router (by Keyring's page name when the link has one, as a `423`'s does, and a URL on Laravel to this app's page of that path; one it has no page for is a toast, and another site's is followed over `http(s)` only), `reload()`, `delete()`, `flushAll()` |
| `InertiaLinkProps` type | Inertia's             | the same shape                                                                                                                                                                                                                                                                 |

The names are Inertia's, so the Inertia kit's export imports these from `@inertiajs/react` itself and has no adapter at all. The Inertia app wraps itself in `AdapterProvider` in `resources/js/app.tsx` (`resources/js/lib/adapter.tsx`), and this app in its root route. The shared components also call `dashboard()`, `edit()` and the like from `@keyringjs/ui-react/routes`, shaped like Wayfinder's (the Inertia kit's export uses its own Wayfinder routes), and import Keyring's helpers from `@keyringjs/keyring/react`, which here is `src/keyring/client.ts`: the headless entry, plus `continue` (see [Settings](#settings)).

What stays in each app: the pages, which load their props their own way, the toaster, and the delete-account card, since deleting has to leave the page differently.

<!-- @monorepo-only:end -->

## One origin

The browser only ever talks to this app's server. It passes everything under `/backend` on to Laravel, without the prefix, and two paths as they are: `/.well-known/passkey-endpoints`, and `/images/emails/*`, the logo and icons in Keyring's emails, which start at this origin like every emailed link (the backend's `docs/headless-api.md` has the layout and every endpoint). Every request is same-origin, so there's no CORS, cookies are the origin's own, and Laravel's CSRF check passes on `Sec-Fetch-Site: same-origin`.

The proxy is `src/server/proxy.ts`, called from the server entry (`src/server.ts`) before TanStack Start sees the request. It:

- keeps the method, body and the browser's headers, minus the hop-by-hop ones and `Host`;
- drops every `X-Forwarded-*` and `Forwarded` header the browser sent (and `X-Real-IP` and the like), and any header with an underscore in its name, since PHP reads `X_Forwarded_For` as `X-Forwarded-For`;
- then sets exactly `X-Forwarded-For` (the browser's address), `X-Forwarded-Host` and `X-Forwarded-Proto` (from `FRONTEND_URL` when it's set, otherwise the `Host` header, port included, and the request's scheme) and `X-Forwarded-Prefix: /backend`;
- refuses a request whose socket address is unknown with a `500`, rather than send it on without `X-Forwarded-For`;
- holds a body of up to 256 KiB in memory (Keyring's largest, a passkey registration with its attestation certificates, is a few tens of KiB), counting as it reads, and answers a larger one (chunked or not) with a `413`, and one still arriving after 15 seconds with a `408`, without calling Laravel. `npm start` also caps bodies at the socket;
- answers a `504` when Laravel hasn't started answering within 30 seconds, and a `502` when it can't be reached;
- passes Laravel's status, headers and every `Set-Cookie` back unchanged, with `Cache-Control: no-store, private`;
- passes redirects back for the browser to follow, never following them itself.

Laravel believes those four headers from loopback only (`TRUSTED_PROXIES` defaults to `127.0.0.1,::1` in headless mode), so run this server and Laravel on the same host. Anything else on that host can set them too, and so can anything that reaches Laravel's port through a tunnel or proxy of its own on that host: keep Laravel's port reachable by this server only (listening on `127.0.0.1`, never on the network), or pin `TRUSTED_PROXIES` to the address this server connects from. Laravel also only answers for `APP_URL`'s host and `FRONTEND_URL`'s, so a made-up `X-Forwarded-Host` gets a `400`, not links to it.

| Variable                   | Default                 |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LARAVEL_URL`              | `http://127.0.0.1:8000` | Where Laravel is, from this server: `php artisan serve`'s address. Required in production.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `FRONTEND_TRUSTED_PROXIES` | empty                   | Proxies in front of this server, such as nginx or Caddy, as addresses or CIDR ranges separated by commas. Only a trusted proxy's `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` are believed: the browser's address is the rightmost one in `X-Forwarded-For` that isn't a trusted proxy (`ip:port` and `[v6]:port` entries count as their address). An entry that isn't an address, such as `unknown`, stops the walk there, and the last trusted hop's address is used, never what's to its left. Left empty, no forwarded header anyone sends counts, and the browser's address is the socket's. An entry that's neither an address nor a range stops the server. |
| `FRONTEND_URL`             | none                    | This app's own address, such as `https://example.com` (Laravel's `APP_URL`). `X-Forwarded-Host` and `X-Forwarded-Proto` always come from it, so a forged `Host` never reaches Laravel. Required in production. Without it (in development and tests), they come from the request, or a trusted proxy.                                                                                                                                                                                                                                                                                                                                                                               |
| `HOST`, `PORT`             | `localhost`, `3000`     | Where `npm start` listens. `npm start` runs with `NODE_ENV=production` unless it's set. The dev server listens on `localhost:3000`, or `FRONTEND_PORT`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

A missing `LARAVEL_URL` or `FRONTEND_URL`, or a bad `FRONTEND_TRUSTED_PROXIES`, stops the production server as it starts (`src/server.ts`), not on its first request. Production is any `NODE_ENV` but `development` and `test`, unset included: only the dev server and the tests have the defaults.

The production server warns as it starts when `FRONTEND_TRUSTED_PROXIES` is empty. Behind a reverse proxy on the same host, every request then comes from `127.0.0.1`, so every visitor is that one address to Laravel and they all share Keyring's rate limits. Set it whenever a proxy is in front; the warning is safe to ignore only when browsers connect to `npm start` directly.

Behind nginx on the same machine, say, set `FRONTEND_TRUSTED_PROXIES=127.0.0.1`, and have nginx set `X-Forwarded-For $proxy_add_x_forwarded_for` (the address nginx saw goes on the end, which is the one that counts). Caddy's `reverse_proxy` sets it itself. Without `FRONTEND_URL`, a trusted proxy's `X-Forwarded-Proto` and `X-Forwarded-Host` count too, their rightmost value: set `X-Forwarded-Proto $scheme` and `X-Forwarded-Host $http_host`.

## Security headers

Keyring sends its security headers only with Laravel's answers, so `src/server/security-headers.ts` sends the same with every page this app renders: `X-Frame-Options: DENY` (no other site can frame the sign in, challenge and confirm pages, or the one-button pages emailed links open), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and `Cross-Origin-Opener-Policy: same-origin-allow-popups`. A page that sets its own keeps it: the pages emailed links open send `Referrer-Policy: no-referrer`.

## Calling Laravel

**In the browser**, `@keyringjs/keyring` sends every request, Keyring's forms and the pages' loads alike. `src/keyring/requests.ts` points it at Laravel once, at startup, and only in the browser:

```ts
configureRequests({
    baseUrl: `${window.location.origin}/backend`,
    csrfCookie: '/api/me',
});
```

`baseUrl` has to be a full URL (`'/backend'` on its own throws), and the `url` props of the pages emailed links open, which are paths on Laravel, go there too. `csrfCookie` isn't needed in this layout: every response from Laravel sets the `XSRF-TOKEN` cookie, the root route loads `/api/me` on every page, and the browser's `Sec-Fetch-Site: same-origin` passes Laravel's CSRF check anyway. It's there for a browser that doesn't send that header: before a write without the cookie, `json()` fetches `/api/me` first.

**On the server**, a route's loader reads from Laravel with `laravelGet()` (`src/lib/laravel.ts`). While the page renders on the server, that goes straight to `LARAVEL_URL` (`src/server/laravel.ts`), with the browser's `Cookie`, `User-Agent` and `Accept-Language`, the same forwarded headers the proxy sets, and every `Set-Cookie` Laravel answers with handed back to the browser: Keyring can move the session to a new record on any request, and a dropped cookie would end a remembered session next time. Each read after the first for the same page sends the cookies the reads before it were given, in place of the browser's (`src/server/cookies.ts`), as the browser would: otherwise a session "remember me" resumed on `/api/me` would send its used cookie again with the page's own read, which Keyring only lets in within `sessions.remember_grace` and otherwise takes for a stolen cookie, ending the session. No `Referer` is sent: it's only for Sanctum, which this backend doesn't use. A read Laravel hasn't answered in 10 seconds, its body included, is given up on, and the page shows its error as Laravel's `504` would. In the browser, `laravelGet()` goes through `/backend` like everything else. Nothing user-specific is ever handed to `configureRequests()`, which is one setting for the whole process. Every page rendered on the server is sent with `Cache-Control: no-store, private`: don't cache them in a CDN either.

The server only reads. Sign ins and every other write go from the browser, so Keyring's rate limits and risk signals see the user's own address.

## Pages

Keyring's routes have no prefix in this backend, so the pages are at Keyring's own paths. The pages emailed links open have to be.

| Path                                       | Page                                                                          |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `/`                                        | welcome                                                                       |
| `/login`, `/register`, `/forgot-password`  | for guests: a signed-in user is sent on                                       |
| `/login/challenge`, `/confirm`             | the second step and step-up, from `useChallenge()`, loading in the browser    |
| `/reset-password/{token}`                  | emailed                                                                       |
| `/email/verify`                            | for a user signed in before verifying (only with `KEYRING_REVEAL_TAKEN=true`) |
| `/email/verify/{id}/{hash}`                | emailed                                                                       |
| `/email-changes/{change}/{action}/{token}` | emailed                                                                       |
| `/devices/{device}/report`                 | emailed                                                                       |
| `/dashboard`, `/settings/*`                | need a session: a guest goes to `/login?redirect=<the page>`                  |

The pages emailed links open are sent with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, and load only in the browser (`ssr: false`), so the request that checks the link comes from the user's own address. Their address, with its token, never goes into another page's `?redirect=`. A link Laravel turns down (a `403`, `404` or `410`) says the link doesn't work. Any other failure, such as no answer or a `429`, says to try again. Keep analytics, session replay and error reporters off these pages.

The root route loads `GET /api/me` for every page, on the server and in the browser. A path no route matches at all, such as a scanner's `/wp-login.php`, is a `404` straight away, without it. When Keyring has ended the session, that answers a `401` `signed-out` once: a page that needs a session sends the user to the login page with Keyring's message. Each signed-in page also loads its own JSON from Laravel, so Laravel decides whether the user may see it: a `403` `enroll-first` or `change-password` goes to `/settings/security`, with Keyring's reason, and a `423` to `/confirm` and back. Anything else that fails shows TanStack Router's error page, rather than an empty form.

Pages render on the server, so a form can be sent before React has taken it over. Every form has `method="post"` (`src/forms.test.ts` checks), so one sent that early never puts what was typed, a password included, in the address.

`?redirect=` only ever holds a path on this site, one that starts with a single `/` and has no control characters (`src/lib/local-path.ts`). It's resolved the way the browser reads it before it's followed, and what's followed is that resolved path, which has to start with a single `/` too, so `/.//elsewhere.example` and `/x/..//elsewhere.example` (both `//elsewhere.example` once resolved) are turned down. A `redirect` in Keyring's answers is followed by its path only, under the same rule.

Signing out (`src/keyring/sign-out.ts`) only leaves the page once `POST /logout` has worked, and forgets the sign-in alerts and the held page kept for the user. When it fails, the reason shows in a toast (or beside the button, on the verify-email pages).

## Settings

The settings pages are the Inertia kit's, loading their props from Laravel's `GET /settings/profile`, `/settings/security` and `/settings/appearance`, and writing with Keyring's JSON routes:

- **Profile** changes the name (`PATCH /settings/profile`), starts and cancels an email change (`POST` and `DELETE /user/email`), resends the verification email, and deletes the account (`DELETE /settings/profile`). Deleting needs a verification from the last 15 minutes: without one, Laravel's `423` goes to `/confirm` and back, and once it's done (a `204`) the app goes to the front page and forgets what it kept.
- **Security** needs that verification to open at all. It adds a passkey or a security key (the browser's own prompt), an authenticator app (its QR code, then a code) and recovery codes, renames, removes and replaces them, changes the password, and lists devices, sessions and the security log, with "Sign out everywhere else". Adding a first second factor asks for the password before it begins (`passwordToAdd` in the page's props), and again if Keyring answers a `422` on `password`. While Keyring holds changes after a new sign-in method (`frozen`), the page says until when, marks the methods it holds, and a refused removal, rename or new set of recovery codes says why, offering a passkey or security key the account has had longer (or an authenticator app, with `skip_with_totp`) to make it now. A user held to add a second factor or to choose a new password sees why, and the rest of the app stays closed until they have.

Keyring's helpers (`enroll()`, `removeAuthenticator()`, `endSession()` and the rest) and the forms send their requests with `json()`, so CSRF and the `/backend` base apply. A `423` from any of them goes to `/confirm` and back to the page, a validation error shows on its field or in a toast, any other failure that goes nowhere (a `429`, a `419`, no answer) in a toast, and an answer that stays on the page loads the page's data again and shows Keyring's message, as the Inertia app's redirect back does. That message is the page's until the user goes somewhere else, as Inertia's flash is: coming back doesn't show it again.

Keyring only gives `continue`, the page a held user was going to, to an app whose pages it serves. So this app keeps that page itself when a hold sends the user to Security: a cookie, `keyring_intended` (`__Host-` and Secure over HTTPS), that lasts an hour and holds the page, the user's id and which hold it was. Once a second factor lifts an `enroll-first` hold, adding a passkey, a security key or an authenticator app hands it back as `continue` (`src/keyring/client.ts`): once the recovery codes are saved, the user carries on there. Once a new password lifts a `change-password` hold, the form goes there itself, with Keyring's message, as the Inertia app does. Only that user gets it back, and only from that hold. It's forgotten when the session ends: signing out, a page that finds the user signed out, or Keyring's `signed-out` answer, and when Security finds nothing holding the user.

### Where answers go

Keyring's headless hooks (`useForm`, `useChallenge`, `usePasskeyLogin`) take a `navigate` callback, `useKeyringNavigate()` in `src/keyring/navigate.ts`, built from the TanStack Router example in Keyring's frontend docs ("Headless Vue and React"; Keyring's Headless Frontends guide itself is written for Nuxt): a `423` from any request goes to `/confirm` and back, a `202` challenge to `/login/challenge`, a completed sign in back to `?redirect=` or the dashboard. Route loaders use the same rules through `follow()`.

What the Inertia app reads from the session after a redirect, this app carries to the next page itself (`src/keyring/notices.ts`): a status's message ("check your email", "you've been signed out", why a hold sends you to Security, why a sign in ran out) in a cookie that lasts a minute and is read once (`__Host-keyring_notice`, Secure, over HTTPS), and a sign in's "was this you?" alerts (`to.answer.alerts`) in memory, shown once on the next page, as the Inertia dashboard shows `keyringAlerts`.

Tab titles end with the app's name, `APP_NAME` from `/api/me`.

## In production

Build once with `npm run build`, then run Laravel behind your PHP server, its queue worker, and this app with `npm start` (from `frontend/`), on the same host, with these set:

- In Laravel's `.env`: `APP_ENV=production` and `APP_DEBUG=false`. In headless mode every answer, an error's included, goes straight to the browser through `/backend`: with `APP_DEBUG=true`, an exception's message, file and stack trace are in its JSON for anyone to read.
- `APP_URL` and `FRONTEND_URL`, in Laravel's `.env` and this app's environment, as the site's `https://` address, such as `https://example.com`. Passkeys need a secure origin, Keyring builds every emailed link from `APP_URL`, and Laravel only answers for those two hosts: a request with any other gets a `400`, except the health check at `/up`, which a load balancer can call by the server's address, and a URL without its scheme, such as `example.com`, makes every request fail. Set `SESSION_SECURE_COOKIE=true` too, so the session cookie is only sent over HTTPS. This app's own cookies (`__Host-keyring_notice`, `__Host-keyring_intended`) are Secure whenever `FRONTEND_URL` is `https://`.
- `LARAVEL_URL`, where this app reaches Laravel, on loopback, such as `http://127.0.0.1:8000`.
- Trusted proxies on both sides. Laravel believes the forwarded headers from loopback only (`TRUSTED_PROXIES` is `127.0.0.1,::1` in headless mode), which is this app's server: leave it, or set it to the addresses this server connects from, never `*`. Laravel's port must only be reachable by this app's server: have your PHP server listen on `127.0.0.1`, and never publish that port or put a tunnel in front of it, or pin `TRUSTED_PROXIES`. In front of this app, set `FRONTEND_TRUSTED_PROXIES` to your load balancer or reverse proxy's addresses (see [One origin](#one-origin)), so the browser's own address reaches Laravel's rate limits and security log, and leave it empty when browsers connect to `npm start` directly.
- A reverse proxy in front, such as nginx, Caddy or a load balancer, whenever `HOST` isn't loopback, with its own caps on request body size, header and idle timeouts, and connections, per client and in all. `npm start` has some limits built in: it holds a request body of up to 256 KiB (a larger one gets a `413`) and gives it 15 seconds to arrive (a `408`), gives a client 30 seconds to send a whole request and 10 to send its headers, and gives Laravel 30 seconds to start answering a request passed on (a `504`) and 10 for a read while rendering a page. Nothing in it limits how many connections a client opens.

<!-- @monorepo-only:start -->

## The export

`node bin/export-kit.mjs tanstack-start <out>` builds the kit's repository from [`kit.json`](kit.json): the backend at the root, minus the Inertia frontend (`resources/js`, `resources/css`, the Vite and TypeScript config) and Wayfinder, and this app in `frontend/`, with `@keyringjs/theme` and `@keyringjs/ui-react` copied into its `src/` and its imports rewritten to `@/...` there. `frontend/` gets its own `package-lock.json`, made from the monorepo's with the versions this workspace has. The root's `package.json` only runs `frontend/`'s scripts, and `.env.example` gets `APP_FRONTEND=headless`, `APP_URL` and `FRONTEND_URL` at `http://localhost:3000`.

## The Keyring package

The kit needs `@keyringjs/keyring` 0.2 for its headless entry point, which isn't published yet, and the backend Keyring 0.4. `package.json` asks for `^0.2.0`. Until it's out, link a checkout of Keyring, built, the way the root README's "Working on Keyring Itself" says, from the repository's root:

```bash
npm install /path/to/keyring/js -w kits/tanstack-start
```

That rewrites `kits/tanstack-start/package.json` and `package-lock.json` to point at the checkout. Don't commit either. A linked package brings its own `node_modules`, so `vite.config.ts` dedupes React and Keyring, bundles them for the server, and lets Vite serve files from wherever it really is.

<!-- @monorepo-only:end -->
