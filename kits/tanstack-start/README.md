# TanStack Start kit

A [TanStack Start](https://tanstack.com/start) (React 19) frontend for the Laravel backend at the root of this repository, talking to it headless: Laravel renders no pages, and this app renders every one from the JSON Laravel and Keyring answer with. It looks the same as the Inertia kit, from the same theme (`@keyringjs/theme`) and components (`@keyringjs/ui-react`).

So far it has the welcome page, the dashboard, every auth page and a stub of the settings layout. The settings pages themselves are still to come.

## Running it

From the repository's root, once the backend is set up (see the root README's "Running it"):

```bash
npm install
npm run dev:tanstack          # http://localhost:3765
```

That runs Laravel's server on `127.0.0.1:8765` with `APP_FRONTEND=headless` and `APP_URL=http://localhost:3765` (over whatever `.env` says), its queue worker and its log, and this app's dev server on `localhost:3765`. `FRONTEND_PORT` and `LARAVEL_PORT` change the ports. The Inertia app's `composer dev` is left as it is, and the two can run side by side.

Open the app as `localhost`, not `127.0.0.1`: passkeys need a secure context, and Keyring's relying party is `APP_URL`'s host. Emails go to `storage/logs/laravel.log`, which the command shows as it's written.

The checks:

```bash
cd kits/tanstack-start
npm run types:check
npm run build
npm test                      # the proxy's header handling and where answers go
```

Lint and format run from the root, with `npm run check`.

## One origin

The browser only ever talks to this app's server. It passes everything under `/backend` on to Laravel, without the prefix, and `/.well-known/passkey-endpoints` as it is (the backend's [docs/headless-api.md](../../docs/headless-api.md) has the layout and every endpoint). Every request is same-origin, so there's no CORS, cookies are the origin's own, and Laravel's CSRF check passes on `Sec-Fetch-Site: same-origin`.

The proxy is `src/server/proxy.ts`, called from the server entry (`src/server.ts`) before TanStack Start sees the request. It:

- keeps the method, body and the browser's headers, minus the hop-by-hop ones and `Host`;
- drops every `X-Forwarded-*` and `Forwarded` header the browser sent (and `X-Real-IP` and the like), then sets exactly `X-Forwarded-For` (the browser's address), `X-Forwarded-Host` (the `Host` header, port included), `X-Forwarded-Proto` and `X-Forwarded-Prefix: /backend`;
- passes Laravel's status, headers and every `Set-Cookie` back unchanged, with `Cache-Control: no-store, private`;
- passes redirects back for the browser to follow, never following them itself.

Laravel believes those four headers from loopback only (`TRUSTED_PROXIES` defaults to `127.0.0.1,::1` in headless mode), so run this server and Laravel on the same host. Anything else on that host can set them too.

| Variable                   | Default                 |                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LARAVEL_URL`              | `http://127.0.0.1:8000` | Where Laravel is, from this server. `npm run dev:tanstack` sets it.                                                                                                                                                                                                                                                                                                                                                                                                       |
| `FRONTEND_TRUSTED_PROXIES` | empty                   | Proxies in front of this server, such as nginx or Caddy, as addresses or CIDR ranges separated by commas. Only a trusted proxy's `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` are believed: the browser's address is the rightmost one in `X-Forwarded-For` that isn't a trusted proxy. Left empty, no forwarded header anyone sends counts, and the browser's address is the socket's. An entry that's neither an address nor a range stops the server. |
| `HOST`, `PORT`             | `localhost`, `3000`     | Where `npm start` listens.                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Behind nginx on the same machine, say, set `FRONTEND_TRUSTED_PROXIES=127.0.0.1`, and have nginx set `X-Forwarded-For $proxy_add_x_forwarded_for` (the address nginx saw goes on the end, which is the one that counts), `X-Forwarded-Proto $scheme` and `X-Forwarded-Host $http_host` (port included). Caddy's `reverse_proxy` sets all three itself.

## Calling Laravel

**In the browser**, `@keyringjs/keyring` sends every request, Keyring's forms and the pages' loads alike. `src/keyring/requests.ts` points it at Laravel once, at startup, and only in the browser:

```ts
configureRequests({
    baseUrl: `${window.location.origin}/backend`,
    csrfCookie: '/api/me',
});
```

`baseUrl` has to be a full URL (`'/backend'` on its own throws), and the `url` props of the pages emailed links open, which are paths on Laravel, go there too. `csrfCookie` isn't needed in this layout: every response from Laravel sets the `XSRF-TOKEN` cookie, the root route loads `/api/me` on every page, and the browser's `Sec-Fetch-Site: same-origin` passes Laravel's CSRF check anyway. It's there for a browser that doesn't send that header: before a write without the cookie, `json()` fetches `/api/me` first.

**On the server**, a route's loader reads from Laravel with `laravelGet()` (`src/lib/laravel.ts`). While the page renders on the server, that goes straight to `LARAVEL_URL` (`src/server/laravel.ts`), with the browser's `Cookie`, `User-Agent` and `Accept-Language`, the same forwarded headers the proxy sets, and every `Set-Cookie` Laravel answers with handed back to the browser: Keyring can move the session to a new record on any request, and a dropped cookie would end a remembered session next time. No `Referer` is sent: it's only for Sanctum, which this backend doesn't use. In the browser, `laravelGet()` goes through `/backend` like everything else. Nothing user-specific is ever handed to `configureRequests()`, which is one setting for the whole process. Every page rendered on the server is sent with `Cache-Control: no-store, private`: don't cache them in a CDN either.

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

The pages emailed links open are sent with `Referrer-Policy: no-referrer`, `Cache-Control: no-store` and `X-Frame-Options: DENY`, and load only in the browser (`ssr: false`), so the request that checks the link comes from the user's own address. Keep analytics, session replay and error reporters off them.

The root route loads `GET /api/me` for every page, on the server and in the browser. When Keyring has ended the session, that answers a `401` `signed-out` once: a page that needs a session sends the user to the login page with Keyring's message. Each signed-in page also loads its own JSON from Laravel, so Laravel decides whether the user may see it: a `403` `enroll-first` goes to `/settings/security`, a `423` to `/confirm` and back.

`?redirect=` only ever holds a path on this site, one that starts with a single `/` (`src/lib/local-path.ts`).

### Where answers go

Keyring's headless hooks (`useForm`, `useChallenge`, `usePasskeyLogin`) take a `navigate` callback, `useKeyringNavigate()` in `src/keyring/navigate.ts`, as Keyring's guide has it for TanStack Router: a `423` from any request goes to `/confirm` and back, a `202` challenge to `/login/challenge`, a completed sign in back to `?redirect=` or the dashboard. Route loaders use the same rules through `follow()`.

What the Inertia app reads from the session after a redirect, this app carries to the next page itself (`src/keyring/notices.ts`): a status's message ("check your email", "you've been signed out", why a sign in ran out) in a short-lived cookie, and a sign in's "was this you?" alerts (`to.answer.alerts`) in memory, shown once on the next page, as the Inertia dashboard shows `keyringAlerts`.

## The Keyring package

The kit needs `@keyringjs/keyring` 0.2 for its headless entry point, which isn't published yet. `package.json` asks for `^0.2.0`. Until it's out, link a checkout of Keyring, built, the way the root README's "Working on Keyring Itself" says, from the repository's root:

```bash
npm install /path/to/keyring/js -w kits/tanstack-start
```

That rewrites `kits/tanstack-start/package.json` and `package-lock.json` to point at the checkout. Don't commit either. A linked package brings its own `node_modules`, so `vite.config.ts` dedupes React and bundles the package for the server, and lets Vite serve files from wherever it really is.

## Layout

```
kits/tanstack-start/
├── server.mjs              # the production server (srvx): npm run build && npm start
├── scripts/dev.mjs         # npm run dev:tanstack: Laravel and this app together
├── vite.config.ts
└── src/
    ├── server.ts           # the server entry: the proxy, then TanStack Start
    ├── server/             # the proxy, its settings, and the server's reads from Laravel
    ├── router.tsx
    ├── routes/             # the pages (file routes), _guest and _app guarding them
    ├── keyring/            # navigate, notices and alerts, requests, the challenge page, factors
    ├── layouts/            # auth, app (sidebar) and settings
    ├── components/         # the app shell's pieces that link with TanStack Router
    ├── hooks/, lib/
    └── styles.css          # the shared theme, and an @source for packages/ui-react
```
