<!-- @monorepo-only:start -->

# Keyring starter kits

Laravel starter kits with [Keyring](https://github.com/keyringphp/keyring) for sign in, passkeys, second factors, sessions and security emails. Every kit shares one Laravel backend, the app at the root of this repository, and each is also published on its own, ready for `laravel new`.

| Kit              | Frontend                                                                | Install                                                        |
| ---------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------- |
| `inertia-react`  | Inertia and React, the app in this repository (`resources/js`)          | `laravel new my-app --using=keyringphp/starter-inertia-react`  |
| `tanstack-start` | TanStack Start, talking to the backend headless (`kits/tanstack-start`) | `laravel new my-app --using=keyringphp/starter-tanstack-start` |
| `nuxt`           | Nuxt (Vue), talking to the backend headless (`kits/nuxt`)               | `laravel new my-app --using=keyringphp/starter-nuxt`           |

## Installing a kit

```bash
laravel new my-app --using=keyringphp/starter-inertia-react
cd my-app
composer dev
```

Without the installer, `composer create-project keyringphp/starter-inertia-react my-app` followed by `npm install && npm run build` does the same (for a headless kit, the TanStack or Nuxt one, `npm install && npm ci --prefix frontend && npm run build`). Either way the new app gets its `.env` from `.env.example`, an app key and a migrated SQLite database, like Laravel's own starter kits.

A kit is a clean starter, not this repository's demo: a plain welcome page and dashboard, every auth page, the settings pages (profile, security, appearance) and Keyring's emails, under the app's own name. `php artisan db:seed` adds one test user, as Laravel's kits do. The demo stays here, for keyringphp.com and the browser tests (see [The demo](#the-demo)).

`APP_URL` in `.env` has to be the address the app is opened at, because Keyring builds the passkey origin and every emailed link from it. For the Inertia kit, `laravel new my-app` sets it (to `http://my-app.test` under Herd or Valet, `http://localhost:8000` otherwise), and `composer create-project` sets `http://localhost:8000`, where `composer dev` serves. `laravel new .` leaves it at `http://localhost`, so set it yourself after that, or whenever you serve the app somewhere else. A headless kit's is the frontend's address, `http://localhost:3000`, where its `composer dev` serves.

Each kit's repository (`keyringphp/starter-<kit>`) is read-only and built from this one on every release, so issues and pull requests come here.

## Layout

```
app/, config/, routes/...   # the Laravel backend every kit shares
app/Demo/, routes/demo.php  # the demo, which no kit gets (see "The demo")
resources/js/               # inertia-react's frontend: its pages, and what only Inertia needs
resources/css/app.css       # inertia-react's stylesheet: the theme, then its @source lines
packages/
├── theme/                  # @keyringjs/theme: Tailwind v4, the palette, shadcn tokens, dark mode, fonts
├── ui-react/               # @keyringjs/ui-react: the shadcn/ui primitives, and the app components,
│                           # layouts and Keyring's settings components both React kits share
└── ui-vue/                 # @keyringjs/ui-vue: the same, written for Vue (shadcn-vue), for the Vue kits
kits/
├── inertia-react/          # kit.json (how to export it) and the README its repository gets
├── tanstack-start/         # the TanStack Start frontend, headless: kit.json, its README and the app
├── nuxt/                   # the Nuxt frontend, headless: kit.json, its README and the app
└── <name>/                 # a headless kit: kit.json and its frontend app
bin/export-kit.mjs          # builds one kit as a standalone Laravel app
.github/workflows/kits.yml  # checks the monorepo and every kit, and publishes them on release
```

The JavaScript side is one npm workspace (`packages/*` and `kits/*`), with one `package-lock.json` at the root.

`@keyringjs/theme` is the one stylesheet every kit imports, React or Vue, so they all look the same:

```css
@import '@keyringjs/theme';
@source '../views';
```

It brings Tailwind and `tw-animate-css` with it. Dark mode follows a `dark` class on `<html>`, and the font stack starts with Inter, whose files come with the theme (`fonts/`, under the SIL Open Font License): every kit imports `@keyringjs/theme/fonts.css` first, so none of them asks another site for a font.

`@keyringjs/ui-react` is what both React kits share, written once so they look and work the same. Its files are imported one at a time, like shadcn's:

```tsx
import { Button } from '@keyringjs/ui-react/button';
import { useIsMobile } from '@keyringjs/ui-react/hooks/use-mobile';
import { cn } from '@keyringjs/ui-react/utils';
import InputError from '@keyringjs/ui-react/components/input-error';
import AppLayout from '@keyringjs/ui-react/layouts/app-layout';
import SignInMethods from '@keyringjs/ui-react/components/keyring/sign-in-methods';
```

It has the primitives; the app's components (`app-shell`, `app-sidebar`, `nav-main`, `nav-footer`, `nav-user`, `user-menu-content`, `breadcrumbs`, `text-link`, `appearance-tabs`, `app-logo`, the inputs, the status note and the rest, under `components/`); the layouts (`layouts/app-layout`, `layouts/auth-layout`, the auth and settings layouts); Keyring's settings components (`components/keyring/`: sign-in methods, change password, recovery codes, devices, sessions, activity), `keyring/actions` (`run()`, which shows Keyring's message or error and handles a `423`) and `keyring/changes` (the password a first second factor takes, and the refusals of frozen sign-in methods, with the proof that makes one such change now); the hooks (`use-appearance`, `use-clipboard`, `use-current-url`, `use-initials`, `use-mobile-navigation`); `keyring/factors` (the challenge's factor components, written against what Keyring's Inertia and headless hooks have in common) and `keyring/format` (`ago()`, places, factor names and the "was this you?" alerts' wording).

The ones that link, post or read the page's props do it through `@keyringjs/ui-react/adapter`: `Link`, `Form`, `usePage()`, `router` and the `InertiaLinkProps` type, the part of Inertia's React API they use, which each app provides once with `<AdapterProvider>`. The Inertia app passes Inertia's own (`resources/js/lib/adapter.tsx`, from `resources/js/app.tsx`), and the TanStack kit its router's and Keyring's headless forms (see [its README](kits/tanstack-start/README.md#shared-components)). They also link with Wayfinder-shaped routes from `@keyringjs/ui-react/routes` (`dashboard()`, `edit()`...) and use the types in `@keyringjs/ui-react/types`, and import Keyring's helpers from `@keyringjs/keyring/react`, which the TanStack kit points at its headless entry.

An exported kit gets the package back in its own source, with the imports rewritten. The Inertia kit's export gets the files where they were before they were shared (`resources/js/components`, `layouts`, `hooks` and `keyring`), and imports the adapter from `@inertiajs/react`, the routes from Wayfinder's `@/routes` and the types from `@/types`, so it has no adapter and reads as if the files had never moved. The TanStack kit's gets them in `frontend/src`.

`@keyringjs/ui-vue` is the same for Vue kits, the Nuxt kit's for now: `@keyringjs/ui-react`'s primitives, app components, layouts, Keyring's settings components and the challenge's factors, written for Vue with [shadcn-vue](https://www.shadcn-vue.com) on Reka UI, with the same markup and classes, so it matches the same screenshots. Its files have Vue's names, and are imported with their extension (`@keyringjs/ui-vue/components/InputError.vue`, `@keyringjs/ui-vue/composables/useAppearance`, `@keyringjs/ui-vue/button`). Its adapter, `@keyringjs/ui-vue/adapter`, is the part of Inertia's Vue API the components use (`Link`, `Form`, `usePage()`, `router`), which an app provides with `provideAdapter()`, and its components import Keyring's helpers from `@keyringjs/keyring/vue`, which the Nuxt kit points at its headless entry (see [its README](kits/nuxt/README.md#shared-components)). The Nuxt kit's export gets them in `frontend/app`.

What stays in the Inertia app: the pages, `pages.test.tsx`, the toaster (`resources/js/components/ui/sonner.tsx`, which shows Inertia's flashed toasts), `toUrl()` and `sameOriginUrl()` (`resources/js/lib/url.ts`, which the export keeps in place of the package's own `lib/url.ts`, so the two have to match), the header layout and its header, and the delete-account card. `components.json` (and the `paths` in `tsconfig.json`) point shadcn's CLI at the package, so `npx shadcn add <component>` writes new primitives to `packages/ui-react/src/components/ui`. An exported kit gets the usual `components.json` back, pointing at its own `resources/js/components/ui`.

## The demo

The app here is also the demo keyringphp.com runs and the browser tests drive: a welcome page with two seeded accounts (one with an authenticator app, shown as a QR code), a dashboard of things to try, the login page's location picker (`KEYRING_LOCATOR=demo`), signed links into each state of the app (`php artisan example:links`), and an email gallery at `/emails`. None of it reaches an exported kit, and nothing in the app is kept twice, once with the demo and once without. Instead the demo lives in its own places, which the kit's manifest excludes:

| Where                         | What                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `app/Demo/`                   | `DemoServiceProvider`, the props it adds to pages (`DemoProps`), its locator, controllers, commands and email gallery |
| `routes/demo.php`             | the location picker's route, and the local-only links and email gallery                                               |
| `database/seeders/Demo/`      | the two demo accounts and their month of history, seeded in place of `DatabaseSeeder`'s test user                     |
| `resources/js/demo/`          | the demo's welcome page and dashboard, and the login page's extras                                                    |
| `packages/ui-react/src/demo/` | the header and sidebar links to this repository, which the shared sidebar imports                                     |
| `resources/views/demo/`       | the email gallery                                                                                                     |
| `tests/Feature/Demo/`         | the demo's tests                                                                                                      |
| `resources/emails/`           | the Maizzle sources of the emails, which kits get built (see [Emails](#emails))                                       |

The browser tests build the app without the demo's pages, login extras and links (`VITE_DEMO=false`), so every kit shows the same pages there. The app reaches the demo only through lines tagged `@monorepo-only`, which the export strips: the provider in `bootstrap/providers.php`, `require __DIR__.'/demo.php'` in `routes/web.php`, the `demoAccounts`, `demoSettings` and `demoLocation` props in `WelcomeController`, `DashboardController` and `HandleInertiaRequests`, the `demo` locator in `config/keyring.php` and `.env.example`, the emailed codes `KeyringServiceProvider` registers for it, the demo's extras on the login page and in the header and sidebar, and the page resolver in `resources/js/app.tsx`. That resolver, `resources/js/demo/pages.ts`, takes a page in `resources/js/demo/pages` over the one of the same name in `resources/js/pages`. The demo's welcome page and dashboard render the plain ones with their own content inside (as `children`), and get the plain page's `layout` when they don't set one, so the header, the alerts and the layout are written once. `resources/js/pages.test.tsx` renders the plain ones, as a kit has them.

The manifest's `forbid` list then names `demo` and `Demo`, and the demo's classes, paths, routes and props, and the export stops if any exported file still has one in its text or its path. A new reference to the demo from shared code has to be tagged, or the export fails.

## Running it

```bash
composer install
npm install                   # the app and every workspace package
cp .env.example .env          # Postgres and Redis settings are in here; adjust to taste
php artisan key:generate
php artisan migrate --seed
composer dev                  # http://localhost:8000
```

`.env.example` here points at a local Postgres on port 5433 and Redis. An exported kit's uses Laravel's defaults instead (SQLite, and the database for the cache).

The checks CI runs:

```bash
npm run check                 # Vite+ lint and format
npm run types:check
npm run build
npm test                      # the page tests (Vitest, through Vite+)
composer test                 # Pint, PHPStan and the PHP tests
node --test bin/              # the export script's own tests
```

## Exporting a kit

```bash
node bin/export-kit.mjs inertia-react /tmp/starter-inertia-react
node bin/export-kit.mjs inertia-react /tmp/starter-inertia-react --force      # empty it first
node bin/export-kit.mjs inertia-react /tmp/starter-inertia-react --skip-lock  # leave the lockfiles as copied
node bin/export-kit.mjs tanstack-start /tmp/starter-tanstack-start
node bin/export-kit.mjs tanstack-start /tmp/starter-tanstack-start --allow-dirty  # with uncommitted changes
node bin/export-kit.mjs nuxt /tmp/starter-nuxt
```

It refuses to run while a tracked file has changes that aren't committed, staged or not: it copies the working tree, so a Keyring checkout linked for local work (see [Working on Keyring Itself](#working-on-keyring-itself)), a path repository in `composer.json` and a `file:` dependency in `package.json`, would ship with the export. Export a clean worktree (`git worktree add /tmp/kit HEAD`), or pass `--allow-dirty` to take the working tree as it is.

The output is what the kit's repository gets: a complete Laravel app with no workspace in it. Run `composer install`, `npm ci` (and for a headless kit `npm ci --prefix frontend`), `npm run build`, `npm test` and `composer ci:check` there to try it. The script needs git, npm and composer, and the monorepo's `node_modules` (for the formatter). It:

1. Copies every file git tracks, as it is in the working tree (clean, unless `--allow-dirty`; untracked files never come along), except `kits/`, `packages/`, `bin/`, `.github/` and the kit's `exclude` list. Symlinks stay symlinks.
2. Inlines the workspace packages the kit uses: copies their files (minus the entry's `exclude`) into the app, rewrites imports of them (`@keyringjs/ui-react/button` becomes `@/components/ui/button` again), and adds their dependencies to the `package.json` of the app they're inlined into.
3. Copies the kit's own files over the result.
4. Leaves out text tagged monorepo-only: a line whose comment (`//`, `#`, `/*`, `<!--`, or the `*` inside a block comment) has `@monorepo-only` as a word of its own, and everything between lines tagged `@monorepo-only` followed by exactly `:start` and `:end`. This README's monorepo sections are blocks, and so are the shadcn paths in `tsconfig.json`; `tsconfig.json` and `vite.config.ts` also have single lines. A tag in any other comment (Blade's `{{-- --}}`, an ini file's `;`, SQL's `--`) isn't recognised, so its line would ship: the export stops when `@monorepo-only` is still in any file it wrote. Code whose imports changed, or that lost a line, goes through the kit's `format` command, but for inlined files under the entry's `unformatted` paths (shadcn's primitives, which the formatter leaves alone here too).
5. Patches `composer.json` and `package.json` (and a headless kit's `frontend/package.json`), and sets keys in `.env.example`.
6. Puts the kit's README, without its monorepo-only text, in front of what's left of this one.
7. Stops with an error if any exported file still names a workspace package anywhere, in an import or not, or has anything in the kit's `forbid` list in its text, its path or (for a binary file, such as an image or a font) its bytes, or is a symlink pointing outside the export, as the file system resolves it, through any other symlink on the way, or at nothing in it, such as an excluded file. Only the lockfiles step 8 rewrites (`package-lock.json`, a headless kit's `frontend/package-lock.json` and `composer.lock`) are left out of that scan. Every symlink it copies is listed.
8. Updates `package-lock.json` and `composer.lock` to match, without moving any version: what the kit removed leaves the locks, and nothing else changes. A headless kit's `frontend/` gets a `package-lock.json` of its own, made from the monorepo's: what its workspace and the packages inlined into it have there, at the paths they'd have on their own, which `npm install --package-lock-only` then trims to what it uses. The export then stops unless every package in those npm lockfiles comes from a registry with its `integrity` hash: a linked or `file:` package (a local checkout, as in [Working on Keyring Itself](#working-on-keyring-itself)), a git dependency (`git+https:`, `git+ssh:` or `git:`, which has no hash to check) or a registry URL without its hash fails it. Local work in the monorepo never runs this check; `--skip-lock`, which leaves the lockfiles as copied, skips it too, so never release an export made with it.

Each kit has a manifest, `kits/<kit>/kit.json` ([inertia-react's](kits/inertia-react/kit.json), [tanstack-start's](kits/tanstack-start/kit.json), [nuxt's](kits/nuxt/kit.json)). Paths are from the repository's root, and a trailing `/` means a directory and everything in it. `readme` and every `to` have to be relative, with no `..` and nothing in `.git`, or the export stops before it writes anything.

| Key          | What it does                                                                                                                                                                                                                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`       | The kit's directory in `kits/`.                                                                                                                                                                                                                                                                                                                      |
| `repository` | Where releases are pushed, like `keyringphp/starter-inertia-react`.                                                                                                                                                                                                                                                                                  |
| `readme`     | A Markdown file put in front of this README, both without their monorepo sections.                                                                                                                                                                                                                                                                   |
| `exclude`    | Paths the export leaves out.                                                                                                                                                                                                                                                                                                                         |
| `forbid`     | Text no exported file may still contain, in its path, its text or its bytes (but for the lockfiles step 8 rewrites): what `exclude` leaves out, like the demo's classes and routes. The export stops with them.                                                                                                                                      |
| `frontend`   | A headless kit's frontend, an npm package of its own in the export: `dir` (like `frontend/`), the `workspace` it comes from (like `kits/tanstack-start`, which has to be one of the root's `workspaces`), and a `package` patch for its `package.json`. It gets its own lockfile, and the dependencies and imports of what's inlined into its `dir`. |
| `inline`     | Workspace packages the kit uses: `package`, the files to copy (`from`, `to`, minus `exclude`), `imports`, from the package's specifiers to the app's (longest match wins), and `unformatted`, files the formatter leaves alone. Imports are rewritten in the app the files go to: the root, or the `frontend`.                                       |
| `copy`       | Files copied over the app last, `from` the monorepo `to` the export, minus an optional `exclude`: a headless kit's frontend, or config that replaces the backend's. `kit.json` never is.                                                                                                                                                             |
| `format`     | A command the code whose imports or monorepo-only lines changed goes through, since a longer or shorter path, or a line taken out, can change how the code around it wraps.                                                                                                                                                                          |
| `composer`   | A [JSON merge patch](https://www.rfc-editor.org/rfc/rfc7396) for `composer.json`: keys are set, and `null` removes one.                                                                                                                                                                                                                              |
| `package`    | The same, for `package.json`.                                                                                                                                                                                                                                                                                                                        |
| `env`        | Keys set in `.env.example`, added at the end when missing. A string is the value, and `{ "value": "3306", "commented": true }` writes `# KEY=3306`.                                                                                                                                                                                                  |

The inertia-react export leaves out the demo, the Maizzle sources of the emails, the browser tests and Octane, which is only here to run them under FrankenPHP: without a server binary installed, Octane would take over `composer dev`. Its components come back where they were before they were shared, with the adapter's imports pointing at `@inertiajs/react`.

The tanstack-start export leaves out the same, and the Inertia frontend: `resources/js`, `resources/css`, the Vite and TypeScript config, and Wayfinder. The backend keeps its Inertia mode, which its tests cover (`config/inertia.php` only checks Inertia's page files where they are), but not that mode's frontend. The kit goes in `frontend/`, without `scripts/` (`npm run dev:tanstack`), with `@keyringjs/theme` in `frontend/src/theme` and `@keyringjs/ui-react` in `frontend/src` (its routes in `frontend/src/lib/routes`, apart from TanStack Router's), and `.npmrc`. The root's `package.json` keeps only `concurrently` and `@laravel/multiplex`, for `composer dev`, and scripts that run `frontend/`'s: `build`, `dev`, `test`, `check` and `types:check`. `composer dev` (`php artisan dev`) then runs Laravel's server on `127.0.0.1:8000` and the frontend's on `localhost:3000`, which is `APP_URL` and `FRONTEND_URL` in `.env.example`, with `APP_FRONTEND=headless`. The Laravel installer only runs `npm install` and `npm run build` at the root, so `composer.json`'s `extra.laravel.installer.post-create-project` hook runs `npm ci --prefix frontend` first (unless it was told `--no-node`), and fails the install when that does, and `composer setup` does the same. The kit is npm only, so `laravel new --pnpm`, `--bun` or `--yarn` aren't supported. In headless mode `composer dev` runs `artisan serve --tries=0`: Laravel's server takes its port or stops, rather than moving to the next free one while the frontend still proxies to the first.

The nuxt export is the tanstack-start one with the Nuxt app in `frontend/` instead (without `scripts/`, `npm run dev:nuxt`): `@keyringjs/theme` in `frontend/app/theme`, and `@keyringjs/ui-vue` in `frontend/app`, but for its layouts, which go in `frontend/app/components/layouts` (`app/layouts` is Nuxt's), and its routes, in `frontend/app/lib/routes`. Its root `package.json`, `.env.example`, installer hook and `composer dev` are the tanstack-start export's.

## CI and releases

`.github/workflows/kits.yml` runs on pushes to `main` and on pull requests. It checks the monorepo, runs the browser tests against each kit (see [Browser tests](#browser-tests)), then exports every kit in `kits/*/kit.json`, installs it (`composer install`, `post-root-package-install`, `key:generate`, `npm ci`, and `npm ci --prefix frontend` for a headless kit), builds it and runs its `npm test` and `composer ci:check`, which for a headless kit lint, typecheck and test `frontend/` too. It doesn't run `post-create-project-cmd` or the installer's own steps; those were checked by hand with the real installer against a local copy.

When a release is published (not a prerelease), each kit's tested export is pushed to its repository as one commit on `main`, tagged with the release's tag. The release job runs in the `release` environment. One-time setup:

1. In this repository's settings, create the `release` environment and limit its deployment to tags (a tag rule such as `v*`), so its secrets are only handed to release runs.
2. Give the `release` environment required reviewers, so no release run gets the deploy keys until a maintainer approves it, whoever pushed the tag.
3. Add a tag ruleset (Settings → Rules → Rulesets, targeting `v*`) that restricts creating, updating and deleting those tags to the maintainers who release, since the environment's tag rule trusts any `v*` tag.
4. Per kit, create the public repository named in its `kit.json`, say `keyringphp/starter-inertia-react`, and add a deploy key with write access.
5. Put that key's private half in a `release` environment secret named after the kit: `STARTER_INERTIA_REACT_DEPLOY_KEY` for `inertia-react`.
6. Add the repository to Packagist, so `laravel new --using` and `composer create-project` can find it.

Until a kit's repository exists, its release is skipped with a notice. Once it exists, a missing secret or a failed check fails the release. Re-running a release is safe: if the tag is already there with the same files, the job succeeds without pushing. A release whose tag isn't `vMAJOR.MINOR.PATCH`, or is older than the newest such tag the kit's repository has, fails rather than push an older export over a newer one.

## About the app

Laravel's React starter kit with Fortify taken out and [Keyring](https://github.com/keyringphp/keyring) put in. Use it to play with Keyring, or to see what moving an app from Fortify to Keyring involves. The welcome page at `http://localhost:8000` has the [demo accounts](#demo-accounts) (with a QR code for the authenticator app) and a short tour, and the dashboard has a card for each thing to try, saying which need a setting turned on.

What you can try:

- Register. The form answers the same whether or not the address has an account, and signs nobody in: you get "check your email", follow the link in `storage/logs/laravel.log`, and sign in. An address that already has an account is emailed instead of being told on the form.
- Sign in with a password, a passkey (including from the email field's autofill), an authenticator app or a recovery code.
- Add a second factor. Everyone needs one here, so an account with only a password is sent to Settings → Security after signing in, and every other page sends it back there until it has a passkey, a security key or an authenticator app. Adding one asks for the password first, until the account has had a second factor for a week, so someone in a copy of the session can't add their own. The first one comes with recovery codes.
- Add an email code, and see what it is: an extra step after your password, not a second factor. The session stays at AAL1 and the app still asks for a real one.
- See your sign-in methods held for a week after you add one: until then the ones you had before can't be removed, renamed or replaced (the new one can always be removed), and the page says until when. A passkey or security key you've had longer can still make one such change now.
- Step-up: Settings → Security and deleting your account need a verification from the last 15 minutes, with the strongest proof the account has. Someone with a security key has to use it to add or remove a sign-in method; a password and an authenticator app's code aren't enough for them.
- Change your email from Settings → Profile. The new address has to confirm, and the old one gets a link to undo the change. The old address has to confirm too, unless you signed in with a second factor the account has had for a week (the two-factor demo account's is dated a month back).
- See your devices and your sessions, with where they are when there's a [locator](#locations), end one or sign out everywhere else (also while adding or removing a sign-in method, with the checkbox), and read the security log: which factors each sign in used, from which browser, and what risk found.
- Get a "Was this you?" banner on the dashboard after failed sign-in attempts, and a reminder to make new recovery codes once one has been used.
- Trip the [risk signals](#risk-signals): get the password wrong five times, wait a minute and sign in, and you're emailed about it. With the demo locator, travel from London to Tokyo in a minute and the sign in is refused.
- Turn on the breached password check (`BREACHED_PASSWORD_CHECK=true`) and sign in to a demo account: `password` is in every breach list, so you're held on Settings → Security until you choose another. A breached new password is refused too.
- Be made to change your password: `php artisan tinker --execute 'Keyring\Facades\Keyring::requirePasswordChange(App\Models\User::firstWhere("email", "2fa@keyring.test"), "Demo");'`, then sign in. Every page sends you to Settings → Security until you have.

<!-- @monorepo-only:end -->

## Notes on running it

Keyring comes from Packagist (`keyring/keyring`) and its browser package from npm (`@keyringjs/keyring`), like in any other app.

The app hashes passwords with argon2id (`HASH_DRIVER` in `.env.example`), where Laravel's default is bcrypt. To bring in accounts hashed with bcrypt, say from an app this one replaces, set `HASH_VERIFY=false`, so they're rehashed as they sign in.

<!-- @monorepo-only:start -->

This app hashed with bcrypt until it moved to argon2id, so a database from before then needs it. For the demo accounts, `php artisan example:reset` does it too. That command is also how to get their recovery codes in the form Keyring makes them now: older, shorter codes are no longer accepted.

<!-- @monorepo-only:end -->

Keyring clears out old devices, sessions, email changes and log entries with `keyring:prune`, which it adds to Laravel's scheduler itself (daily at 03:00, see `php artisan schedule:list`). It only runs where the scheduler does: `php artisan schedule:work` locally, or the usual cron entry on a server.

Passkeys need a secure context. `http://localhost` counts, so open the app as `localhost`, not `127.0.0.1`. `APP_URL` has to match the address in your browser, because Keyring builds the passkey origin and every emailed link from it.

Emails (codes, email change links, security notices) go to `storage/logs/laravel.log`. `composer dev` shows that log as it's written.

On a server, set `APP_ENV=production` and `APP_DEBUG=false`: `.env.example` turns debug on for local work, and with it an error shows its message, file and stack trace to whoever caused it. Laravel only answers for `APP_URL`'s host (and, headless, `FRONTEND_URL`'s): a request with any other `Host` gets a `400`, so no link it builds can follow a made-up one. Both have to be full URLs, scheme included: one without a host, such as `example.com`, makes every request fail rather than trusting every host. The health check at `/up` answers at any host, so a load balancer can call it by the server's address. Laravel skips the host check when `APP_ENV` is `local`.

Whatever browsers connect to, run it behind a reverse proxy (nginx, Caddy, a load balancer) that caps request body size, header and idle timeouts, and connections, per client and in all, whenever it listens on anything but loopback: a headless kit's `npm start` whenever its `HOST` isn't loopback, and the PHP server unless it sets those limits itself. The headless kits' servers have some built in: they hold a request body passed on to Laravel of up to 256 KiB and give it 15 seconds to arrive, give a client 30 seconds to send a whole request and 10 to send its headers, and give Laravel 30 seconds to start answering a request passed on and 10 for a read while rendering a page. Nothing in them limits how many connections a client opens.

Every page Laravel sends, the app's own as well as Keyring's, has Keyring's security headers (`AddSecurityHeaders`, added to the `web` group in `bootstrap/app.php`): `X-Frame-Options: DENY`, so no other site can frame a page and line its own button up over one of yours, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin` (`no-referrer` on the pages emailed links open), `Cross-Origin-Opener-Policy: same-origin-allow-popups` and `Cache-Control: no-store, private`. That last one keeps signed-in pages out of shared and browser caches, and also out of the browser's back/forward cache, so going back reloads the page rather than showing it as it was. A response that sets its own `X-Frame-Options` (or a `Content-Security-Policy` with `frame-ancestors`) or `Cross-Origin-Opener-Policy` keeps it; to change the others, add your own middleware after it, or take it out of the `web` group.

<!-- @monorepo-only:start -->

To see how they look, open `http://localhost:8000/emails` while running locally: a gallery of every email the app sends, Keyring's and Laravel's verification and password reset emails, each with sample content (see [Emails](#emails)).

<!-- @monorepo-only:end -->

## Risk signals

`KeyringServiceProvider` runs all but one of Keyring's [risk signals](https://github.com/keyringphp/keyring/blob/main/docs/risk.md), and Keyring's own response does the rest: a second factor at medium, an email to the owner from high, a refused sign in at critical.

| Signal                                                                                                        | Here                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NewDevice`, `InactiveAccount`, `RepeatedFactorFailures`, `SuccessAfterFailures`, `SessionFingerprintChanged` | always on                                                                                                                                                           |
| `RecentlyChangedRecovery`                                                                                     | always on: email changes are on, and an address that changed in the last week shouldn't be trusted on its own                                                       |
| `NewCountry`, `ImpossibleTravel`                                                                              | always on, and quiet until there's a [locator](#locations)                                                                                                          |
| `BreachedPassword`                                                                                            | with `BREACHED_PASSWORD_CHECK=true`, since it calls Have I Been Pwned at every password sign in                                                                     |
| `CredentialStuffing`                                                                                          | off: it counts failures on other accounts from the same IP address, which a stranger on the owner's network can add, and at 40 it would take the owner's 75 past 90 |

The scores add up, and 90 refuses the sign in, so they're kept to sums where a stranger can't get the real owner refused. The most the owner's own sign in can score is a new device (15) in a new country (30) after 90 quiet days (30): 75. A changed email address (25) can't come on top of the quiet days, since changing it takes a signed-in session. Anyone who knows the address can add failed attempts on top, so `SuccessAfterFailures` scores 10 here instead of Keyring's 30, which would take that sign in to 105. With 10 it's 85, which asks for a second factor and emails the owner. Every enrolled user gives a second factor at every sign in here anyway, so the lower score gives nothing up. `RepeatedFactorFailures` only counts failures after the right password, so it isn't a stranger's to raise (the owner's own mistyped codes can still add it to their next sign in). With the breach check on, `BreachedPassword` scores 0: a breached password holds its owner on Settings → Security whatever it scores, and at Keyring's 40 it would add up to a refusal. `tests/Feature/RiskSignalsTest.php` checks these sums.

A new country (30) and impossible travel (60) together score 90, so a sign in from Tokyo a minute after London is refused.

### Locations

Nothing is located by default. `KEYRING_LOCATOR` in `.env` picks a locator (`config/keyring.php`):

```ini
KEYRING_LOCATOR=cloudflare   # Cloudflare's CF-IPCountry (and city and coordinates) headers
```

<!-- @monorepo-only:start -->

The demo has one more, `KEYRING_LOCATOR=demo`: a "Pretend to be in" picker on the login page, only when `APP_ENV` is `local` or `testing`. It's `App\Demo\DemoLocator`, a demo aid and nothing more: it puts each request wherever the login page's picker says (a cookie, London until you pick), so the location signals can be tried on a machine where every request comes from `127.0.0.1`. Anyone can set that cookie, so it's only taken when `APP_ENV` is `local` or `testing`. Anywhere else `KEYRING_LOCATOR=demo` means no locator, and the picker and its route are gone. Paris after London is a new country, which asks for a second factor. Tokyo or New York straight after is impossible travel too, and the sign in is refused (and logged, and emailed). Locations also show on Settings → Security.

<!-- @monorepo-only:end -->

`cloudflare` is Keyring's `HeaderLocator`. Only use it when every request has to come through Cloudflare: anyone who can reach the app directly can send those headers and say where they are. For a real lookup by IP address, see [Locations with stevebauman/location](https://github.com/keyringphp/keyring/blob/main/docs/recipes.md#locations-with-stevebaumanlocation).

### Breached passwords

Left unset, `BREACHED_PASSWORD_CHECK` keeps Keyring's default: new passwords are checked against Have I Been Pwned in production only, so local and test runs make no network calls.

```ini
BREACHED_PASSWORD_CHECK=true              # check new passwords everywhere, and every password sign in (the BreachedPassword signal)
BREACHED_PASSWORD_CHECK=false             # don't check at all, production included
BREACHED_PASSWORD_REFUSE_UNCHECKED=true   # refuse a new password while the service can't be reached
```

Sign ins are only checked with `true`, since that's a network call at every password sign in.

Only the first five characters of the password's SHA-1 leave the server.

## Emails

Keyring sends its own emails, and this app gives every one of them its look: the twelve security notices, the five emails a flow needs, and Laravel's own verification and password reset emails. Each is two Blade views in `resources/views/emails/keyring`, HTML and plain text, with the logo and icons in `public/images/emails`.

<!-- @monorepo-only:start -->

The views are built with [Maizzle](https://maizzle.com), from the templates in `resources/emails`. The kits get the built views without the templates or Maizzle.

```
resources/emails/
├── components/               # the design: Shell (logo, card, footer), Hero, Details,
│                             # Action (Outlook-safe button), Callout, tones.ts...
├── images.mjs                # draws the logo and icons into public/images/emails
└── keyring/
    ├── notice.vue            # all twelve security notices
    ├── verification-code.vue
    ├── confirm-email-change.vue
    ├── email-change-notice.vue
    ├── email-address-in-use.vue
    ├── already-registered.vue
    ├── verify-email.vue      # Laravel's VerifyEmail
    └── reset-password.vue    # Laravel's ResetPassword
```

```bash
npm run emails         # build them into resources/views/emails/keyring
npm run emails:dev     # Maizzle's preview server, with hot reload
npm run emails:images  # redraw the logo and icons after changing the list
```

`emails:images` draws them in Chromium with Playwright, so it needs `npx playwright install chromium` once.

The templates are Vue files with Tailwind classes. Maizzle inlines the CSS and writes each one out as two Blade views, HTML and plain text, which are committed so the app runs without a build. Anything that changes per email is a Blade variable wrapped in `<Raw>`, which Maizzle passes through untouched:

```vue
<Lead><Raw>{{ $intro }}</Raw></Lead>
```

<!-- @monorepo-only:end -->

Every email has the same frame: the logo (the app's key, as in the sidebar), a card with an icon and a coloured bar in the email's tone, and a footer saying why it was sent and, for the security emails, who to contact if it wasn't you. Alerts (a new device, unusual activity, a failed second step, a locked account, a copied key) are red or amber, confirmations (a new password, a sign-in method added, a changed email address) green, and the rest indigo. Codes get a large code block, and links a button with the full link under it for mail apps that won't open it. Dark mode follows `prefers-color-scheme` where the mail app supports it. The logo and icons are PNGs, since many mail apps won't show an SVG.

Keyring sends the security notices itself, so the app only gives them their look. One callback in `KeyringServiceProvider` builds every notice from the `emails.keyring.notice` view, and `App\Notifications\Keyring\NoticeMail` picks each notice's tone, icon, label, details (the key's name, the recovery codes left, what the risk signals noticed) and advice:

```php
SecurityNotice::toMailUsing(Notifications\NoticeMail::build(...));
VerifyEmail::toMailUsing(Notifications\LaravelMail::verifyEmail(...));
ResetPassword::toMailUsing(Notifications\LaravelMail::resetPassword(...));
```

The five emails a flow needs (the emailed code, the two for an email change, and the two that answer an address that's already taken) each have their own template, so they're the app's own classes in `app/Notifications/Keyring`, registered with `Keyring::notifications()`.

Blade escapes what the HTML views print, so a name someone typed for their security key can't add a link to a genuine security email. The plain text views print values as they are, since there's no markup to protect.

<!-- @monorepo-only:start -->

While developing, [`/emails`](http://localhost:8000/emails) shows a gallery of every email with sample content, grouped into security alerts, confirmations, the emails a flow needs and Laravel's two, with `/emails/{type}` showing one of them and `/emails/{type}/text` its plain text. The pages only exist when `APP_ENV` is `local`. `App\Demo\EmailGallery` makes the samples.

<!-- @monorepo-only:end -->

The logo, icons and links in every email start at `APP_URL` (`Keyring::linkRoot()`), never at the request that caused the email: `asset()` would follow the `Host` header, and anyone asking for a password reset can send a forged one.

<!-- @monorepo-only:start -->

## Demo accounts

| Email               | Password   | Second step                                                                                                                                            |
| ------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `demo@keyring.test` | `password` | none yet: signing in takes you to Settings → Security to add one                                                                                       |
| `2fa@keyring.test`  | `password` | authenticator app with secret `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`, recovery codes `demo-code-aaaa-aaaa-aaaa-aaaa-aa` and the same with `b`, `c` and `d` |

Add that secret to any authenticator app to get codes for the second account. A code works during its own 30 seconds only, so the phone's clock has to be right. Recovery codes are 26 characters, typed with or without the dashes. To put both accounts back the way they started:

```bash
php artisan example:reset
```

To jump straight into one state of the app, like halfway through a sign in waiting on a code, or signed in on Settings → Security, print a signed link to each one (local only, they work for a day):

```bash
php artisan example:links
php artisan example:links --base=https://your-machine.example:9420   # reached some other way
```

Each link signs the browser out first, then signs in or starts the sign in as one of the demo accounts. Behind a proxy like `tailscale serve`, set `TRUSTED_PROXIES=127.0.0.1` so the app believes it's on HTTPS.

<!-- @monorepo-only:end -->

## Headless frontends

The same backend serves frontends Laravel doesn't serve, such as a TanStack Start or Nuxt app on one origin that passes everything under `/backend` on to Laravel. Set `APP_FRONTEND=headless` and `APP_URL` to the frontend's address: Laravel then renders no pages, the app's pages and Keyring's answer JSON requests with their name and props, `GET /api/me` has the shared props, and Keyring sends users to the frontend's pages. [docs/headless-api.md](docs/headless-api.md) lists the settings and every endpoint with its JSON. Inertia stays the default, and Inertia visits get what they always have.

Headless, Laravel trusts a proxy on loopback by default (`TRUSTED_PROXIES` is `127.0.0.1,::1`), since that's how the frontend's server on the same host passes on the browser's host, scheme and address. Anything else that reaches Laravel's port from loopback is believed too, so Laravel's port must only be reachable by the frontend's server (listening on `127.0.0.1`, with no tunnel or published port in front of it), or `TRUSTED_PROXIES` should be pinned to the address the frontend's server connects from.

Headless mode needs Keyring 0.4 or later, and the headless kits `@keyringjs/keyring` 0.2 or later, neither released yet. Until they are, `composer.json` stays on Keyring `^0.3`, which runs the Inertia app but not headless mode.

<!-- @monorepo-only:start -->

The TanStack Start kit in `kits/tanstack-start` and the Nuxt kit in `kits/nuxt` are two of them. `npm run dev:tanstack` and `npm run dev:nuxt` run them with this backend in headless mode, on `http://localhost:3765` (one at a time, since they use the same ports): see [the TanStack kit's README](kits/tanstack-start/README.md) and [the Nuxt kit's](kits/nuxt/README.md).

<!-- @monorepo-only:end -->

## What changed from Laravel's starter kit

The app started as Laravel's React starter kit, with Fortify taken out and Keyring put in:

- `laravel/fortify` and `laravel/chisel` removed. `keyring/keyring` added, with its migrations published.
- `App\Models\User` uses `HasKeyring`. Email and password can only change through Keyring's flows.
- `App\Providers\KeyringServiceProvider` turns on every factor but emailed codes (there to uncomment, since they aren't a second factor), a two-factor policy once someone has a second factor, the `keyring.enrolled` middleware that makes everyone add one, every security email and every risk signal (the breached password one behind a setting).
- `config/keyring.php` has the features, the page people are sent to for a second factor or a new password and the one the emails about a new sign-in method link to (all `/settings/security`), the list of words a password mustn't be made up of, the breached password check and the locator, both picked from `.env`.
- `app/Notifications/Keyring` holds every email Keyring sends, with its views in `resources/views/emails/keyring`.
- Laravel's page names already match Keyring's (`auth/login`, `auth/challenge`…), so only step-up confirmation is remapped, to the challenge page.
- New pages: `auth/challenge` (second step and step-up), and the pages emailed links open, each with one button that posts the link's token or signature in the body: `auth/email-change`, `auth/device-report` and `auth/email-verification`. Login gained passkey sign-in, and shows Keyring's message for whatever sent you there.
- A key for a logo, and a sidebar link to Keyring's docs.
- A welcome page about the demo instead of Laravel's, a dashboard of things to try, sidebar links to this repository, and emailed codes turned on, to show what they are. <!-- @monorepo-only -->
- Settings → Security lists sign-in methods (the password form opens from the password's row; adding a first second factor asks for the password; while Keyring holds changes after a new method, the page says until when, and a refused change offers a key the account has had longer), where you're signed in (devices and sessions, with one "Sign out everywhere else"), and recent activity. It talks to Keyring's JSON routes through `@keyringjs/keyring`, with `run()` from the shared `keyring/actions.ts` (`resources/js/keyring/actions.ts` in the Inertia kit) handling the 423 step-up answer and showing Keyring's own messages.
- `HandleInertiaRequests` shares the flashed `status` and its message from `Keyring::statusMessage()`.
- Settings → Profile changes the name directly and the email through Keyring's confirmed flow.
- Laravel's Fortify tests were rewritten against Keyring (`php artisan test`), and `npm test` runs the frontend's own tests (the Inertia kit's render the welcome page and the dashboard).

## OWASP ASVS

Keyring's docs have a page on what to turn on for each level of [OWASP ASVS 5.0.0](https://github.com/OWASP/ASVS/tree/v5.0.0_release/5.0), chapters V6 and V7. This app is set up for Level 2 as far as configuration goes:

|                                                                                                          | Where                                                                                    |
| -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| A second factor for everyone (6.3.3)                                                                     | `keyring.enrolled` in `KeyringServiceProvider`, `enrollment_url` in `config/keyring.php` |
| Passwords of 64 characters and more (6.2.9)                                                              | `HASH_DRIVER=argon2id`                                                                   |
| Authenticator app codes good for 30 seconds (6.5.5)                                                      | `Totp` with `window` 0 in `KeyringServiceProvider`                                       |
| Registration, sign in and password resets that don't say who has an account (6.3.8)                      | `registration.reveal_taken` left off                                                     |
| A list of words passwords mustn't be made up of (6.1.2, 6.2.11)                                          | `passwords.context` in `config/keyring.php`                                              |
| An inactivity timeout and an overall one (7.3.1, 7.3.2)                                                  | Keyring's defaults: two hours unused, 30 days in all                                     |
| Seeing and ending sessions, and the offer to end the others when a sign-in method changes (7.4.3, 7.5.2) | Settings → Security                                                                      |
| Emails about changes and suspicious sign ins (6.3.5, 6.3.7)                                              | every notice registered in `KeyringServiceProvider`                                      |
| The security log, pruned daily                                                                           | `Features::securityLog()`, and Laravel's scheduler                                       |
| Passwords checked against breaches (6.2.12)                                                              | Keyring's default, in production. `BREACHED_PASSWORD_CHECK=true` checks everywhere       |

`tests/Feature/KeyringConformanceTest.php` runs Keyring's own conformance suite against this setup.

What configuration can't do, and a real app still has to: serve over HTTPS (with `SESSION_SECURE_COOKIE=true`, which also gives Keyring's cookies their `__Host-` names), write down its timeouts and its word list, and give administrators a way to end someone's sessions (`php artisan keyring:sign-out`) and a process for someone who has lost every sign-in method.

<!-- @monorepo-only:start -->

Two things in the demo aren't for a real app: it registers emailed codes, to show what they are, which goes against Level 3, and it seeds two accounts with a published password.

<!-- @monorepo-only:end -->

<!-- @monorepo-only:start -->

## Browser tests

`tests/e2e` drives the real pages in Chromium with Playwright, including passkeys and security keys through Chrome's virtual authenticator. The same specs run against each kit, picked with `E2E_KIT`:

```bash
npx playwright install chromium   # once
npm run test:browser              # the Inertia kit (E2E_KIT=inertia-react)
npm run test:browser:tanstack     # the TanStack kit (E2E_KIT=tanstack-start)
npm run test:browser:nuxt         # the Nuxt kit (E2E_KIT=nuxt)
```

They build the assets and serve the app with a throwaway SQLite database (`database/e2e.sqlite`) and their own `.env.e2e` (`tests/e2e/serve.sh`): the Inertia kit on `http://localhost:8137`, or a headless kit's production server (its `npm start`) on `http://localhost:3765` with Laravel headless behind it on `127.0.0.1:8765`. Mail is written to `storage/logs/laravel.log`, where the tests read the links and codes it carries. Before starting, they check that the booted app really uses that database, so your dev database and server are left alone. Run one kit at a time: they all use the same database. Each kit is its own Playwright project, named after it.

The specs don't know which kit they drive: the paths, labels and words are the same. Two things really differ, and `tests/e2e/helpers.ts` says so once each: a page that needs a session sends a guest to `/login?redirect=...` in the headless kits, where Laravel keeps the page in the session (`sentToLogin`), and the headless kits' requests to Laravel go through `/backend` (`laravelPath()`). A spec only for the headless kits skips the Inertia kit with `headless`, from `tests/e2e/env.ts`.

### Screenshots

`tests/e2e/screenshots.spec.ts` shoots every page (the guest pages, the second step and step-up, the dashboard and the settings pages, a held user's security page, and the pages emailed links open), in light and dark, at a desktop's and a phone's width. Every kit compares against the same screenshots, in `tests/e2e/screenshots`, made from the Inertia kit, so a page that drifts from the other kits' fails. They're made with the browser in Playwright's Docker image (`mcr.microsoft.com/playwright:v<the installed @playwright/test>-noble`), the one CI's browser job runs in (pinned there by tag and digest, in `.github/workflows/kits.yml`: bumping `@playwright/test` means updating both, with the new tag's digest from `docker buildx imagetools inspect mcr.microsoft.com/playwright:v<version>-noble`), so they match to the pixel: no more than 50 pixels of a page may differ, which one missing control or changed word is far over. Only times and IP addresses are masked, each on its own (`components/keyring/details.tsx` puts them in a `<time>` and a `<span>`), so a place, a hint or the wording around them still counts. The builds leave the demo out (`VITE_DEMO=false`), every kit loads the same Inter files from `@keyringjs/theme` (no font comes from another site, so the job needs no CDN), and the welcome page's arrow is an icon, since `→` isn't in Inter and would fall back to whatever font the system has.

After changing how a page looks on purpose, change it in every kit (or in `packages/ui-react` and `packages/ui-vue`), then make the screenshots again from the Inertia kit, and check the headless kits against them, with Docker running:

```bash
npm run test:browser:screenshots                           # the Inertia kit, with --update-snapshots=all
E2E_KIT=tanstack-start tests/e2e/container.sh screenshots  # the TanStack kit against them
E2E_KIT=nuxt tests/e2e/container.sh screenshots            # and the Nuxt kit
```

`tests/e2e/container.sh` runs the app here, as usual, and the browser in that image, on the host's network, so it needs Docker on Linux. Arguments go to `playwright test`, so `tests/e2e/container.sh` on its own runs every spec that way. Look the new screenshots over before committing them. Run with a browser outside the image (`npm run test:browser`), the screenshots may differ by more than that.

To run the same tests under Octane, with one long-lived FrankenPHP worker (the strictest check that nothing leaks from one person's request to the next):

```bash
php artisan octane:install --server=frankenphp   # once, downloads the server
npm run test:browser:octane
```

Or with several workers, each replaced after a few requests:

```bash
E2E_OCTANE_WORKERS=8 E2E_OCTANE_MAX_REQUESTS=20 npm run test:browser:octane
```

`tests/e2e/attestation.spec.ts` covers security keys that have to prove who made them. The demo takes any security key, and these settings (only the browser tests set them, by adding them to `.env.e2e` and reloading Octane's workers) turn that on:

```ini
SECURITY_KEY_ATTESTATION=true                       # requireAttestation() on the security key factor
KEYRING_ATTESTATION_ROOTS=/path/to/maker-root.pem   # the makers to trust, separated by commas
SECURITY_KEY_MODELS=2fc0579f-8113-47ea-b116-bb5a8db9202a   # optional: allowOnly() these AAGUIDs
```

Chrome's virtual authenticator attests with a certificate it signs itself and makes afresh for every registration, always with the same key. So the tests read one from a registration of their own and have the app trust that as the maker's root. For a maker the app doesn't trust they use Yubico's real root (`tests/e2e/fixtures`). A real key's certificate chain, and the browser asking the person whether the site may see the key's make and model, are not covered by this.

`KEYRING_REVEAL_TAKEN=true` is one more setting only the browser tests use. It turns on `keyring.registration.reveal_taken`, for the two pages nobody reaches without it: with it a new user is signed in before verifying their address, sees `auth/verify-email`, and verifies with the button on `auth/email-verification`.

CI runs them against every kit (Octane aside), screenshots included. They aren't part of the exported kits.

<!-- @monorepo-only:end -->

## Working on Keyring Itself

To try changes to Keyring here before they're released, put a checkout of it next to this app (`../keyring`) and point Composer at it:

```bash
composer config repositories.keyring path ../keyring
composer require keyring/keyring:@dev
```

Composer then symlinks `../keyring`. For the browser package, `npm install ../keyring/js` after building it there (`cd ../keyring/js && bun install && bun run build`). Don't commit either change: `git checkout composer.json composer.lock package.json package-lock.json` and `composer install && npm install` put the published versions back.

<!-- @monorepo-only:start -->

The headless kits need `@keyringjs/keyring` 0.2, which isn't published yet, so link it the same way, with `npm install ../keyring/js -w kits/tanstack-start` and `npm install ../keyring/js -w kits/nuxt`. That changes each kit's `package.json` and `package-lock.json`: don't commit those either. `npm install` only works without the link once 0.2 is published. While either is linked, `bin/export-kit.mjs` refuses to export, since the links would ship: export from a clean worktree instead (see [Exporting a kit](#exporting-a-kit)).

<!-- @monorepo-only:end -->
