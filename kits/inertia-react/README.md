# Keyring starter kit: Inertia + React

A Laravel app with [Keyring](https://github.com/keyringphp/keyring) for sign in, passkeys, second factors, sessions and security emails, and an Inertia and React frontend.

This repository is built from [keyringphp/example](https://github.com/keyringphp/example) on every release and is read-only: send issues and pull requests there.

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

Either way you get a `.env` with an app key and a migrated SQLite database. To add the [demo accounts](#demo-accounts), run `php artisan db:seed`. Their password is published, so keep them out of anything real.

`APP_URL` in `.env` has to be the address you open the app at: Keyring builds the passkey origin and every emailed link from it. `laravel new my-app` sets it (to `http://my-app.test` under Herd or Valet, `http://localhost:8000` otherwise), and `composer create-project` sets `http://localhost:8000`, where `composer dev` serves. After `laravel new .`, or to serve the app anywhere else, set it yourself.
