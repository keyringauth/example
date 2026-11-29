# Keyring starter kit: Nuxt

A Laravel starter kit with [Keyring](https://github.com/keyringphp/keyring) for sign in, passkeys, second factors, sessions and security emails, and a [Nuxt](https://nuxt.com) 4 (Vue 3) frontend that talks to Laravel headless: Laravel renders no pages, and the frontend renders every one from the JSON Laravel and Keyring answer with. It looks and works the same as the Inertia and TanStack Start kits.

<!-- @monorepo-only:start -->

This is `kits/nuxt` in the monorepo, exported as `keyringphp/starter-nuxt` with the backend at its root and this app in `frontend/` (see [The export](#the-export)). It shares its theme (`@keyringjs/theme`) with every kit, and its components (`@keyringjs/ui-vue`) with any Vue kit to come.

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
laravel new my-app --using=keyringphp/starter-nuxt
cd my-app
composer dev                  # http://localhost:3000
```

Or without the Laravel installer:

```bash
composer create-project keyringphp/starter-nuxt my-app
cd my-app
npm install && npm ci --prefix frontend && npm run build
composer dev
```

The kit uses npm: `frontend/` is an npm package of its own, with its own `package-lock.json`, and the root's scripts run its with `npm --prefix frontend`. `laravel new --pnpm`, `--bun` or `--yarn` aren't supported, so leave them off. If installing the frontend fails, so does `laravel new`.

Either way you get a `.env` with an app key and a migrated SQLite database. `php artisan db:seed` adds a test user, `test@example.com` with the password `password`, who is asked to add a second factor at their first sign in.

Open the app at `http://localhost:3000`, the frontend's address. `composer dev` runs Laravel's server on `127.0.0.1:8000`, its queue worker and its log, and Nuxt's dev server on `localhost:3000`, which passes everything under `/backend` on to Laravel. Both run on this machine, and Laravel believes the frontend's forwarded headers from loopback only. To use other ports, set `SERVER_PORT` (Laravel's), `FRONTEND_PORT` and `LARAVEL_URL` (`http://127.0.0.1:<SERVER_PORT>`) when you run it, and `APP_URL` in `.env` to the frontend's address. Laravel's server keeps to its port: when something else is already on `8000` (or `SERVER_PORT`), it stops with "Failed to listen", rather than moving to `8001` while the frontend still passes `/backend` on to `8000`, where another app would answer. Free the port, or pick others. Nuxt's dev server moves to another port when its own is taken, and says so: open that one, or free `3000`, since `APP_URL` has to match the address in your browser.

`APP_URL` in `.env` is the frontend's address, `http://localhost:3000`, since Keyring builds the passkey origin and every emailed link from it, and `APP_FRONTEND=headless` turns Laravel's pages off. Open the app as `localhost`, not `127.0.0.1`: passkeys need a secure context, and the relying party is `APP_URL`'s host. To serve it anywhere else, set `APP_URL` (and the frontend's `FRONTEND_URL`) to that address.

## Layout

```
app/, config/, routes/...   # the Laravel backend: its pages answer JSON
docs/headless-api.md        # every endpoint the frontend calls, with its JSON
frontend/                   # the Nuxt app, an npm package of its own
├── nuxt.config.ts          # the emailed links' route rules, and the build
├── server.mjs              # the production server: npm run build, then npm start
├── server/                 # Nitro's side
│   ├── middleware/         # backend.ts: the proxy to Laravel
│   ├── plugins/            # the security headers, and the settings checked at start
│   └── lib/                # the proxy, its settings, and the server's reads from Laravel
├── app/
│   ├── app.vue, error.vue
│   ├── pages/              # the pages (file routes)
│   ├── layouts/app.vue     # the signed-in pages' layout, with their breadcrumbs
│   ├── middleware/         # /api/me on every page, and the guards (auth, guest)
│   ├── plugins/            # the router adapter, where Keyring's requests go, typed fields
│   ├── adapter.ts          # what the shared components link and post through
│   ├── lib/                # router-adapter.ts (that, for Vue Router), Laravel reads, pages' loads
│   ├── keyring/            # navigate, notices and alerts, the challenge page,
│   │                       # Keyring's helpers (client.ts), factors and wording
│   ├── components/         # the app shell, Keyring's settings components, layouts/, ui/ (shadcn-vue)
│   ├── composables/, types/
│   ├── theme/              # the Tailwind theme and fonts
│   └── styles.css
├── test/                   # what the unit tests have in Nuxt's place
└── vite.config.ts          # the unit tests, lint and format (Vite+), not Nuxt's build
```

`frontend/` has its own `package.json` and `package-lock.json`. The root's `package.json` only runs its scripts: `npm run build`, `npm run dev`, `npm test`, `npm run check` and `npm run types:check` all run in `frontend/`. The Laravel installer runs `npm ci --prefix frontend` itself (the `post-create-project` hook in `composer.json`), before its own `npm install` and `npm run build`.

The app imports what it uses, components and composables both, so it turns off Nuxt's auto-imported components (`components: { dirs: [] }`). Nuxt's own, such as `NuxtLink` and `NuxtPage`, are imported from `#components`, and its composables from `#imports`. The shadcn-vue primitives are in `app/components/ui`, the app's layouts (app, auth, settings) in `app/components/layouts`, so they're never taken for Nuxt layouts: `app/layouts/app.vue` is the one Nuxt layout.

The backend still has its Inertia mode, which its tests cover (`APP_FRONTEND` set to anything but `headless`), but not the Inertia kit's frontend that mode needs: `resources/views/app.blade.php` is its root view.

The checks:

```bash
npm run check                 # lint and format (Vite+), in frontend/
npm run types:check           # nuxt typecheck
npm run build
npm test                      # the proxy, the guards, where answers go, notices, the router adapter
npm run test:build --prefix frontend  # builds, then checks the built server's headers and settings
composer ci:check             # all of those, then Pint, PHPStan and the PHP tests
```

<!-- @monorepo-only:start -->

## Running it in the monorepo

From the repository's root, once the backend is set up (see the root README's "Running it"):

```bash
npm install
npm run dev:nuxt              # http://localhost:3765
```

That runs Laravel's server on `127.0.0.1:8765` with `APP_FRONTEND=headless` and `APP_URL=http://localhost:3765` (over whatever `.env` says), its queue worker and its log, and Nuxt's dev server on `localhost:3765` (`scripts/dev.mjs`). `FRONTEND_PORT` and `LARAVEL_PORT` change the ports. The Inertia app's `composer dev` is left as it is, and the two can run side by side. They share one database and, since cookies don't keep ports apart, one session cookie on `localhost`: signing in or out in one signs you in or out in the other. The TanStack kit's `npm run dev:tanstack` uses the same ports, so run one headless kit at a time.

Emails go to `storage/logs/laravel.log`, which the command shows as it's written.

The checks, from `kits/nuxt`:

```bash
npm run types:check
npm test                      # this kit's tests, and packages/ui-vue's
npm run test:build            # builds, then checks the built server's headers and settings
npx vue-tsc --noEmit -p ../../packages/ui-vue
```

Lint and format run from the root, with `npm run check`. CI runs all of these in the monorepo job, then exports the kit and runs the export's checks (see [The export](#the-export)). The browser tests run against this kit with `npm run test:browser:nuxt` (see the root README's "Browser tests").

### Shared components

Everything that looks the same in every Vue kit is written once, in `packages/ui-vue`: the shadcn-vue primitives (on [Reka UI](https://reka-ui.com)), the sidebar and its nav, the breadcrumbs, the layouts (app, auth and settings), the text link, the appearance tabs and Keyring's settings components (sign-in methods, change password, recovery codes, devices, sessions, activity), the factors of the challenge page, and the composables (`useAppearance`, `useClipboard`, `useCurrentUrl`, `useInitials`, `useIsMobile`, `useMobileNavigation`). They're `packages/ui-react`'s, written for Vue, with the same markup and classes, so every kit matches the same screenshots. Their file names are Vue's (`components/InputError.vue`, `composables/useAppearance.ts`), and they're imported one at a time, with the extension:

```ts
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { useAppearance } from '@keyringjs/ui-vue/composables/useAppearance';
import { factors } from '@keyringjs/ui-vue/keyring/factors';
```

The ones that link, post or read the page's props do it through `@keyringjs/ui-vue/adapter`, which each app provides once, with `provideAdapter()`: the part of Inertia's Vue API they use, by Inertia's names, so a Vue kit on Inertia could import them from `@inertiajs/vue3` itself.

| From the adapter | This app (`app/lib/router-adapter.ts`)                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Link`           | an anchor that navigates with Vue Router, and with `as="button"`, a button that sends its method to Laravel (`/logout` signs out)                                                                                                                                              |
| `Form`           | a form that posts the fields it holds when it's sent with Keyring's headless `useForm()`, which goes where the answer says. A failure that's no field's and goes nowhere, such as a `429`, is a toast, and the default slot's `error`                                          |
| `usePage()`      | a reactive `{ url, props }`: the route, and `/api/me` with the `status` and `statusMessage` flashed to the page, until the user goes to another                                                                                                                                |
| `router`         | `visit()` with the router (by Keyring's page name when the link has one, as a `423`'s does, and a URL on Laravel to this app's page of that path; one it has no page for is a toast, and another site's is followed over `http(s)` only), `reload()`, `delete()`, `flushAll()` |

`app/plugins/adapter.ts` provides it. The shared components also call `dashboard()`, `edit()` and the like from `@keyringjs/ui-vue/routes`, shaped like Wayfinder's, and import Keyring's helpers from `@keyringjs/keyring/vue`, which here is `app/keyring/client.ts` (the alias in `nuxt.config.ts`): the headless entry, plus `continue` (see [Settings](#settings)).

What stays in the app: the pages, which load their props their own way, the toaster, the "was this you?" banner, and the delete-account card, since deleting has to leave the page differently.

<!-- @monorepo-only:end -->

## One origin

The browser only ever talks to this app's server. It passes everything under `/backend` on to Laravel, without the prefix, and two paths as they are: `/.well-known/passkey-endpoints`, and `/images/emails/*`, the logo and icons in Keyring's emails, which start at this origin like every emailed link (the backend's `docs/headless-api.md` has the layout and every endpoint). Every request is same-origin, so there's no CORS, cookies are the origin's own, and Laravel's CSRF check passes on `Sec-Fetch-Site: same-origin`.

The proxy is `server/lib/proxy.ts`, run by Nitro's server middleware (`server/middleware/backend.ts`) before Nuxt sees the request. Not with h3's `proxyRequest()`, which passes on every header the browser sent, forwarded ones included. It reads the request from Node's own, not with h3's helpers, which believe a browser's `X-Forwarded-Proto: https` by default, and it:

- keeps the method, body and the browser's headers, minus the hop-by-hop ones and `Host`;
- drops every `X-Forwarded-*` and `Forwarded` header the browser sent (and `X-Real-IP` and the like), and any header with an underscore in its name, since PHP reads `X_Forwarded_For` as `X-Forwarded-For`;
- then sets exactly `X-Forwarded-For` (the browser's address, the socket's), `X-Forwarded-Host` and `X-Forwarded-Proto` (from `FRONTEND_URL` when it's set, otherwise the `Host` header, port included, and the socket's scheme) and `X-Forwarded-Prefix: /backend`;
- refuses a request whose socket address is unknown with a `500`, rather than send it on without `X-Forwarded-For`;
- holds a body of up to 256 KiB in memory (Keyring's largest, a passkey registration with its attestation certificates, is a few tens of KiB), counting as it reads, and answers a larger one (chunked or not) with a `413`, and one still arriving after 15 seconds with a `408`, without calling Laravel;
- answers a `504` when Laravel hasn't started answering within 30 seconds, and a `502` when it can't be reached;
- passes Laravel's status, headers and every `Set-Cookie` back unchanged, with `Cache-Control: no-store, private`;
- passes redirects back for the browser to follow, never following them itself.

Laravel believes those four headers from loopback only (`TRUSTED_PROXIES` defaults to `127.0.0.1,::1` in headless mode), so run this server and Laravel on the same host. Anything else on that host can set them too, and so can anything that reaches Laravel's port through a tunnel or proxy of its own on that host: keep Laravel's port reachable by this server only (listening on `127.0.0.1`, never on the network), or pin `TRUSTED_PROXIES` to the address this server connects from. Laravel also only answers for `APP_URL`'s host and `FRONTEND_URL`'s, so a made-up `X-Forwarded-Host` gets a `400`, not links to it.

Under `nuxt dev`, Nitro runs the server in a worker behind a proxy of its own, on a local socket with no address, and that proxy only says who the browser is when the browser hasn't said so itself. So in development the browser's address is loopback's: the dev server listens on `localhost` only. Keep it that way: don't start it with `--host`, or share it through a tunnel (ngrok, Cloudflare Tunnel, `tailscale serve` and the like), since every visitor would reach Laravel as loopback, and share one address in its rate limits and security log. The production server always reads the socket.

| Variable                   | Default                 |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LARAVEL_URL`              | `http://127.0.0.1:8000` | Where Laravel is, from this server: `php artisan serve`'s address. Required in production, that is in any build `npm run build` made, however it's started; the default is for the dev server only.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `FRONTEND_TRUSTED_PROXIES` | empty                   | Proxies in front of this server, such as nginx or Caddy, as addresses or CIDR ranges separated by commas. Only a trusted proxy's `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host` are believed: the browser's address is the rightmost one in `X-Forwarded-For` that isn't a trusted proxy (`ip:port` and `[v6]:port` entries count as their address). An entry that isn't an address, such as `unknown`, stops the walk there, and the last trusted hop's address is used, never what's to its left. Left empty, no forwarded header anyone sends counts, and the browser's address is the socket's. An entry that's neither an address nor a range stops the server. |
| `FRONTEND_URL`             | none                    | This app's own address, such as `https://example.com` (Laravel's `APP_URL`). `X-Forwarded-Host` and `X-Forwarded-Proto` always come from it, so a forged `Host` never reaches Laravel. Required in production. Without it (the dev server only), they come from the request, or a trusted proxy.                                                                                                                                                                                                                                                                                                                                                                                    |
| `HOST`, `PORT`             | `localhost`, `3000`     | Where the production server listens: `localhost` unless `HOST` (or Nitro's `NITRO_HOST`) says otherwise, whether it's started with `npm start` (`server.mjs`) or as `node .output/server/index.mjs`, where Nitro's own default would be every interface (`server/plugins/settings.ts`). `npm start` runs with `NODE_ENV=production`. The dev server listens on `localhost:3000`, or `FRONTEND_PORT`.                                                                                                                                                                                                                                                                                |

A missing `LARAVEL_URL` or `FRONTEND_URL`, or a bad `FRONTEND_TRUSTED_PROXIES`, stops the production server as it starts (`server/plugins/settings.ts`), not on its first request. That's any build, however it's started and whatever `NODE_ENV` says: only `nuxt dev` has the defaults.

The production server warns as it starts when `FRONTEND_TRUSTED_PROXIES` is empty. Behind a reverse proxy on the same host, every request then comes from `127.0.0.1`, so every visitor is that one address to Laravel and they all share Keyring's rate limits. Set it whenever a proxy is in front; the warning is safe to ignore only when browsers connect to `npm start` directly.

Behind nginx on the same machine, say, set `FRONTEND_TRUSTED_PROXIES=127.0.0.1`, and have nginx set `X-Forwarded-For $proxy_add_x_forwarded_for` (the address nginx saw goes on the end, which is the one that counts). Caddy's `reverse_proxy` sets it itself. Without `FRONTEND_URL`, a trusted proxy's `X-Forwarded-Proto` and `X-Forwarded-Host` count too, their rightmost value: set `X-Forwarded-Proto $scheme` and `X-Forwarded-Host $http_host`. Nitro has no cap of its own on a request body, so set one in front too (nginx's `client_max_body_size`), as the proxy only holds 256 KiB.

## Security headers

Keyring sends its security headers only with Laravel's answers, so `server/plugins/security-headers.ts` sends the same with every page Nuxt renders, error pages and a middleware's redirects included: `X-Frame-Options: DENY` (no other site can frame the sign in, challenge and confirm pages, or the one-button pages emailed links open), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` and `Cross-Origin-Opener-Policy: same-origin-allow-popups`. A page that sets its own keeps it: the pages emailed links open send `Referrer-Policy: no-referrer`, from their route rules in `nuxt.config.ts`. Nuxt's `X-Powered-By` is left off. A request that fails and asks for JSON (rather than a page) gets Nitro's JSON error, answered by `server/error.ts`, whose `url` is only the path, never a host from the request's forwarded headers. `npm run test:build` checks all of these against the built server.

## Calling Laravel

**In the browser**, `@keyringjs/keyring` sends every request, Keyring's forms and the pages' loads alike. `app/plugins/keyring-requests.client.ts` points it at Laravel once, at startup, and only in the browser (a `.client` plugin):

```ts
configureRequests({
    baseUrl: `${window.location.origin}/backend`,
    csrfCookie: '/api/me',
});
```

`baseUrl` has to be a full URL (`'/backend'` on its own throws), and the `url` props of the pages emailed links open, which are paths on Laravel, go there too. `csrfCookie` isn't needed in this layout: every response from Laravel sets the `XSRF-TOKEN` cookie, every page loads `/api/me`, and the browser's `Sec-Fetch-Site: same-origin` passes Laravel's CSRF check anyway. It's there for a browser that doesn't send that header: before a write without the cookie, `json()` fetches `/api/me` first.

**On the server**, a page's middleware reads from Laravel with `laravelGet()` (`app/lib/laravel.ts`). While the page renders on the server, that goes straight to `LARAVEL_URL` (`server/lib/laravel.ts`), with the browser's `Cookie`, `User-Agent` and `Accept-Language`, the same forwarded headers the proxy sets, and every `Set-Cookie` Laravel answers with handed back to the browser: Keyring can move the session to a new record on any request, and a dropped cookie would end a remembered session next time. Each read after the first for the same page sends the cookies the reads before it were given, in place of the browser's (`server/lib/cookies.ts`), as the browser would: otherwise a session "remember me" resumed on `/api/me` would send its used cookie again with the page's own read, which Keyring only lets in within `sessions.remember_grace` and otherwise takes for a stolen cookie, ending the session. Not with Nuxt's `useRequestFetch()`, which passes the browser's cookies on but drops the ones Laravel sets. No `Referer` is sent: it's only for Sanctum, which this backend doesn't use. A read Laravel hasn't answered in 10 seconds, its body included, is given up on, and the page shows its error as Laravel's `504` would. In the browser, `laravelGet()` goes through `/backend` like everything else.

Nothing user-specific is ever handed to `configureRequests()`, which is one setting for the whole process. What a page loaded is Nuxt's state (`useState()`), one per request on the server, and handed to the browser with the page. What this app keeps in modules, the flash, the sign-in alerts and who's signed in in the tab, only ever changes in the browser, so one visitor's never reaches the next one's page. `experimental.asyncContext` keeps Nuxt's composables on the request they're for across every `await` on the server.

Every page rendered on the server, error pages and redirects included, is sent with `Cache-Control: no-store, private` (the pages emailed links open with `no-store`, from their route rules). There's no `swr` or `isr` route rule, and don't add one, or cache the pages in a CDN: a page rendered with one visitor's session would be served to the next.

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

The pages emailed links open are sent with `Referrer-Policy: no-referrer` and `Cache-Control: no-store`, and render only in the browser (`ssr: false`), their route rules in `nuxt.config.ts`, so the request that checks the link comes from the user's own address. Vue Router matches a path whatever its case, and Nuxt folds the case of the route rules to match, so `/Reset-Password/<token>` gets the same rules (`test/build.test.mjs` checks). To make routes case-sensitive, set `router.options.sensitive` in `nuxt.config.ts`, where Nuxt reads it for the route rules too, not only in `app/router.options.ts`. Their address, with its token, never goes into another page's `?redirect=`. A link Laravel turns down (a `403`, `404` or `410`) says the link doesn't work. Any other failure, such as no answer or a `429`, says to try again. Keep analytics, session replay and error reporters off these pages.

Every page starts with `GET /api/me` (`app/middleware/01.me.global.ts`), on the server and in the browser, on every visit. A path no page matches, such as a scanner's `/wp-login.php`, is Nuxt's `404` without it. When Keyring has ended the session, that answers a `401` `signed-out` once: a page that needs a session sends the user to the login page with Keyring's message. Each signed-in page also loads its own JSON from Laravel in its middleware (`loadPage()` in `app/lib/page.ts`), every time it's visited, as an Inertia visit does, so Laravel decides whether the user may see it: a `403` `enroll-first` or `change-password` goes to `/settings/security`, with Keyring's reason, and a `423` to `/confirm` and back. Anything else that fails, `/api/me` included, shows Nuxt's error page (`app/error.vue`), rather than an empty form: in the browser too, where the middleware throws it as a fatal error (`app/lib/load-failed.ts`), since Nuxt otherwise only cancels the navigation and shows nothing. On the server, a page that sends the browser elsewhere answers a `302` straight away (`app/lib/redirect.ts`), without rendering, or reading from Laravel for, the page it sends it to. When the browser takes over a page the server rendered, the middleware doesn't run again: what it loaded came with the page.

Pages render on the server, so a form can be sent before Vue has taken it over. Every form has `method="post"` (`app/forms.test.ts` checks), so one sent that early never puts what was typed, a password included, in the address. Anything typed into a field before then is kept: hydrating a field with `v-model` would empty it, so `app/plugins/typed-before-hydration.client.ts` notes what's typed until the app has hydrated, and gives it back. And a field with `autofocus` only takes the focus as it mounts when nobody's typing in another field, so the rest of a password typed before then doesn't land in the email field.

`?redirect=` only ever holds a path on this site, one that starts with a single `/` and has no control characters (`app/lib/local-path.ts`). It's resolved the way the browser reads it before it's followed, and what's followed is that resolved path, which has to start with a single `/` too, so `/.//elsewhere.example` and `/x/..//elsewhere.example` (both `//elsewhere.example` once resolved) are turned down. A `redirect` in Keyring's answers is followed by its path only, under the same rule.

Signing out (`app/keyring/sign-out.ts`) only leaves the page once `POST /logout` has worked, and forgets the sign-in alerts and the held page kept for the user. When it fails, the reason shows in a toast (or beside the button, on the verify-email pages).

## Settings

The settings pages are the Inertia kit's, loading their props from Laravel's `GET /settings/profile`, `/settings/security` and `/settings/appearance`, and writing with Keyring's JSON routes:

- **Profile** changes the name (`PATCH /settings/profile`), starts and cancels an email change (`POST` and `DELETE /user/email`), resends the verification email, and deletes the account (`DELETE /settings/profile`). Deleting needs a verification from the last 15 minutes: without one, Laravel's `423` goes to `/confirm` and back, and once it's done (a `204`) the app goes to the front page and forgets what it kept.
- **Security** needs that verification to open at all. It adds a passkey or a security key (the browser's own prompt), an authenticator app (its QR code, then a code) and recovery codes, renames, removes and replaces them, changes the password, and lists devices, sessions and the security log, with "Sign out everywhere else". Adding a first second factor asks for the password before it begins (`passwordToAdd` in the page's props), and again if Keyring answers a `422` on `password`. While Keyring holds changes after a new sign-in method (`frozen`), the page says until when, marks the methods it holds, and a refused removal, rename or new set of recovery codes says why, offering a passkey or security key the account has had longer (or an authenticator app, with `skip_with_totp`) to make it now. A user held to add a second factor or to choose a new password sees why, and the rest of the app stays closed until they have.

Keyring's helpers (`enroll()`, `removeAuthenticator()`, `endSession()` and the rest) and the forms send their requests with `json()`, so CSRF and the `/backend` base apply. A `423` from any of them goes to `/confirm` and back to the page, a validation error shows on its field or in a toast, any other failure that goes nowhere (a `429`, a `419`, no answer) in a toast, and an answer that stays on the page loads the page's data again and shows Keyring's message, as the Inertia app's redirect back does. That message is the page's until the user goes somewhere else, as Inertia's flash is: coming back doesn't show it again.

Keyring only gives `continue`, the page a held user was going to, to an app whose pages it serves. So this app keeps that page itself when a hold sends the user to Security: a cookie, `keyring_intended` (`__Host-` and Secure over HTTPS), that lasts an hour and holds the page, the user's id and which hold it was. Once a second factor lifts an `enroll-first` hold, adding a passkey, a security key or an authenticator app hands it back as `continue` (`app/keyring/client.ts`): once the recovery codes are saved, the user carries on there. Once a new password lifts a `change-password` hold, the form goes there itself, with Keyring's message, as the Inertia app does. Only that user gets it back, and only from that hold. It's forgotten when the session ends: signing out, a page that finds the user signed out, or Keyring's `signed-out` answer, and when Security finds nothing holding the user.

### Where answers go

Keyring's headless hooks (`useForm`, `useChallenge`, `usePasskeyLogin`, from `@keyringjs/keyring/vue-headless`) take a `navigate` callback, `useKeyringNavigate()` in `app/keyring/navigate.ts`, built from the Nuxt example in Keyring's Headless Frontends guide: a `423` from any request goes to `/confirm` and back, a `202` challenge to `/login/challenge`, a completed sign in back to `?redirect=` or the dashboard. The pages' middleware uses the same rules through `follow()`.

The Vue hooks keep a form's fields on the form itself, for `v-model` (`form.email`), so no field can be named after the form's own properties, such as `errors` or `data`. `usePasskeyLogin()` gives its state as refs on a plain object: take them out of it (`const { supported, processing, error } = passkey`) to use them in a template.

What the Inertia app reads from the session after a redirect, this app carries to the next page itself (`app/keyring/notices.ts`): a status's message ("check your email", "you've been signed out", why a hold sends you to Security, why a sign in ran out) in a cookie that lasts a minute and is read once (`__Host-keyring_notice`, Secure, over HTTPS), and a sign in's "was this you?" alerts (`to.answer.alerts`) in memory, shown once on the next page, as the Inertia dashboard shows `keyringAlerts`.

Tab titles end with the app's name, `APP_NAME` from `/api/me`.

## In production

Build once with `npm run build`, then run Laravel behind your PHP server, its queue worker, and this app with `npm start` (from `frontend/`), on the same host, with these set:

- In Laravel's `.env`: `APP_ENV=production` and `APP_DEBUG=false`. In headless mode every answer, an error's included, goes straight to the browser through `/backend`: with `APP_DEBUG=true`, an exception's message, file and stack trace are in its JSON for anyone to read.
- `APP_URL` and `FRONTEND_URL`, in Laravel's `.env` and this app's environment, as the site's `https://` address, such as `https://example.com`. Passkeys need a secure origin, Keyring builds every emailed link from `APP_URL`, and Laravel only answers for those two hosts: a request with any other gets a `400`, except the health check at `/up`, which a load balancer can call by the server's address, and a URL without its scheme, such as `example.com`, makes every request fail. Set `SESSION_SECURE_COOKIE=true` too, so the session cookie is only sent over HTTPS. This app's own cookies (`__Host-keyring_notice`, `__Host-keyring_intended`) are Secure whenever `FRONTEND_URL` is `https://`.
- `LARAVEL_URL`, where this app reaches Laravel, on loopback, such as `http://127.0.0.1:8000`.
- Trusted proxies on both sides. Laravel believes the forwarded headers from loopback only (`TRUSTED_PROXIES` is `127.0.0.1,::1` in headless mode), which is this app's server: leave it, or set it to the addresses this server connects from, never `*`. Laravel's port must only be reachable by this app's server: have your PHP server listen on `127.0.0.1`, and never publish that port or put a tunnel in front of it, or pin `TRUSTED_PROXIES`. In front of this app, set `FRONTEND_TRUSTED_PROXIES` to your load balancer or reverse proxy's addresses (see [One origin](#one-origin)), so the browser's own address reaches Laravel's rate limits and security log, and leave it empty when browsers connect to `npm start` directly.
- `HOST`, when a proxy on another machine connects to this app: the built server listens on `localhost` unless told otherwise, `npm start` or not.
- A reverse proxy in front, such as nginx, Caddy or a load balancer, whenever `HOST` isn't loopback, with its own caps on request body size, header and idle timeouts, and connections, per client and in all. The built server has some limits built in, `npm start` or not: the proxy holds a body it passes on of up to 256 KiB (a larger one gets a `413`) and gives it 15 seconds to arrive (a `408`), the server gives a client 30 seconds to send a whole request and 10 to send its headers (`server/plugins/settings.ts`, since Nitro has no setting for them), and Laravel gets 30 seconds to start answering a request passed on (a `504`) and 10 for a read while rendering a page. Nitro caps no other request body, and nothing in it limits how many connections a client opens.

<!-- @monorepo-only:start -->

## The export

`node bin/export-kit.mjs nuxt <out>` builds the kit's repository from [`kit.json`](kit.json): the backend at the root, minus the Inertia frontend (`resources/js`, `resources/css`, the Vite and TypeScript config) and Wayfinder, and this app in `frontend/`, with `@keyringjs/theme` copied into `frontend/app/theme` and `@keyringjs/ui-vue` into `frontend/app` (its layouts in `app/components/layouts`, its routes in `app/lib/routes`), and its imports rewritten to `~/...` there. `frontend/` gets its own `package-lock.json`, made from the monorepo's with the versions this workspace has. The root's `package.json` only runs `frontend/`'s scripts, and `.env.example` gets `APP_FRONTEND=headless`, `APP_URL` and `FRONTEND_URL` at `http://localhost:3000`.

## The Keyring package

The kit needs `@keyringjs/keyring` 0.2 for its headless entry point, which isn't published yet, and the backend Keyring 0.4. `package.json` asks for `^0.2.0`. Until it's out, link a checkout of Keyring, built, the way the root README's "Working on Keyring Itself" says, from the repository's root:

```bash
npm install /path/to/keyring/js -w kits/nuxt
```

That rewrites `kits/nuxt/package.json` and `package-lock.json` to point at the checkout. Don't commit either. A linked package brings its own `node_modules`, so `nuxt.config.ts` dedupes Vue and Keyring, bundles Keyring for the server, and lets Vite serve files from wherever it really is.

<!-- @monorepo-only:end -->
