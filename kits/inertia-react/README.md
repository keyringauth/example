# Keyring starter kit: Inertia + React

A Laravel starter kit with [Keyring](https://github.com/keyringphp/keyring) for sign in, passkeys, second factors, sessions and security emails, and an Inertia and React frontend.

This repository is built from [keyringphp/example](https://github.com/keyringphp/example) on every release and is read-only: send issues and pull requests there.

## What's in it

- A welcome page with links to log in and register, and a dashboard to build on.
- Every auth page: log in (with a password, a passkey from the email field's autofill or its own button), register, verify an email address, forgot and reset password, the second step of a sign in, and step-up confirmation.
- Settings: Profile (the name, and the email address through Keyring's confirmed change), Security (sign-in methods, the password, devices and sessions, and recent activity) and Appearance.
- Keyring's emails, and Laravel's verification and password reset emails, in one look.
- Everyone needs a second factor (a passkey, a security key or an authenticator app): until they've added one, every page sends them to Settings → Security. `App\Providers\KeyringServiceProvider` sets that up, with the factors, the risk signals and the emails.

The UI uses the app's name, `APP_NAME` in `.env`.

## Install

```bash
laravel new my-app --using=keyringphp/starter-inertia-react
cd my-app
composer dev                  # http://localhost:8000
```

Or without the Laravel installer:

```bash
composer create-project keyringphp/starter-inertia-react my-app
cd my-app
npm install && npm run build
composer dev
```

Either way you get a `.env` with an app key and a migrated SQLite database. `php artisan db:seed` adds a test user, `test@example.com` with the password `password`, who is asked to add a second factor at their first sign in.

`APP_URL` in `.env` has to be the address you open the app at: Keyring builds the passkey origin and every emailed link from it. `laravel new my-app` sets it (to `http://my-app.test` under Herd or Valet, `http://localhost:8000` otherwise), and `composer create-project` sets `http://localhost:8000`, where `composer dev` serves. After `laravel new .`, or to serve the app anywhere else, set it yourself.

## In production

- In `.env`: `APP_ENV=production` and `APP_DEBUG=false`. `.env.example` turns debug on for local work, and with it any error page shows the exception's message, file, stack trace and the request to whoever caused it.
- `APP_URL` as the site's `https://` address, such as `https://example.com`, and `SESSION_SECURE_COOKIE=true`. Passkeys need a secure origin, Keyring builds every emailed link from `APP_URL`, and Laravel only answers for `APP_URL`'s host: a request with any other `Host` gets a `400`, except the health check at `/up`, which a load balancer can call by the server's address. An `APP_URL` without its scheme, such as `example.com`, makes every request fail.
- `TRUSTED_PROXIES`, when a load balancer or reverse proxy is in front, as its addresses, never `*`: only then is it believed about HTTPS and the visitor's address.
- A reverse proxy in front of your PHP server, such as nginx, Caddy or a load balancer, whenever it listens on anything but loopback, with caps on request body size, header and idle timeouts, and connections, per client and in all, unless the PHP server sets them itself. `php artisan serve` is for local work only.

## Security headers

Every page Laravel sends, the app's own as well as Keyring's, has Keyring's security headers (`AddSecurityHeaders`, added to the `web` group in `bootstrap/app.php`): `X-Frame-Options: DENY`, so no other site can frame a page and line its own button up over one of yours, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` (`no-referrer` on the pages emailed links open), `Cross-Origin-Opener-Policy: same-origin-allow-popups` and `Cache-Control: no-store, private`. That last one keeps signed-in pages out of shared and browser caches, and also out of the browser's back/forward cache, so going back reloads the page rather than showing it as it was. A response that sets its own `X-Frame-Options` (or a `Content-Security-Policy` with `frame-ancestors`) or `Cross-Origin-Opener-Policy` keeps it; to change the others, add your own middleware after it, or take it out of the `web` group.
