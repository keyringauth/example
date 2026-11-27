#!/usr/bin/env bash
# A throwaway app for the browser tests: its own SQLite database (also for
# sessions and the cache), no queue, and mail written to the log, where the
# tests read the links it carries. Builds the assets, starts the database
# from scratch, then serves the kit E2E_KIT names (tests/e2e/env.ts):
#
# - inertia-react: the app on $PORT, with PHP's own server, or with Octane
#   when E2E_SERVER=octane.
# - tanstack-start and nuxt, the headless kits: Laravel headless on
#   $LARAVEL_PORT (127.0.0.1 only), and the kit's production server on $PORT,
#   passing /backend on to it.
#
# Every build leaves out the demo's pages and links (VITE_DEMO=false), so the
# kits show the same pages. Playwright runs this.
set -euo pipefail
cd "$(dirname "$0")/../.."

export APP_ENV=e2e
export VITE_DEMO=false
kit="${E2E_KIT:-inertia-react}"
database="$PWD/database/e2e.sqlite"

if [[ "$kit" == tanstack-start || "$kit" == nuxt ]]; then
    frontend="APP_FRONTEND=headless"
else
    frontend="APP_FRONTEND=inertia"
fi

cat > .env.e2e <<ENV
APP_NAME="Keyring Example"
APP_ENV=e2e
APP_KEY=base64:$(head -c 32 /dev/urandom | base64)
APP_DEBUG=true
APP_URL=http://localhost:$PORT
$frontend
DB_CONNECTION=sqlite
DB_DATABASE=$database
SESSION_DRIVER=database
CACHE_STORE=database
QUEUE_CONNECTION=sync
MAIL_MAILER=log
HASH_DRIVER=argon2id
ARGON_MEMORY=1024
ARGON_TIME=1
LOG_CHANNEL=single
ENV

# Never point the browser tests at a real database: ask the app itself.
actual=$(php artisan tinker --execute 'echo config("database.default")."|".config("database.connections.sqlite.database");')
if [[ "$actual" != "sqlite|$database" ]]; then
    echo "The e2e app would use '$actual', not $database. Stopping." >&2
    exit 1
fi

rm -f "$database" public/hot
touch "$database"
php artisan migrate --seed --force --no-interaction >/dev/null

if [[ "$frontend" == APP_FRONTEND=headless ]]; then
    (cd "kits/$kit" && npm run build >/dev/null)

    # Laravel on loopback only, where it trusts the kit's forwarded headers.
    (
        export PHP_CLI_SERVER_WORKERS=4
        cd public
        exec php -S "127.0.0.1:$LARAVEL_PORT" ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php \
            >/dev/null 2>&1
    ) &
    laravel=$!
    trap 'kill "$laravel" 2>/dev/null || true' EXIT

    # On 127.0.0.1, as PHP's server below: the browser still opens
    # localhost, and every kit sees (and shows) the same address. Each kit's
    # `npm start` is its server.mjs.
    cd "kits/$kit"
    HOST=127.0.0.1 PORT="$PORT" \
        LARAVEL_URL="http://127.0.0.1:$LARAVEL_PORT" \
        FRONTEND_URL="http://localhost:$PORT" \
        node server.mjs &
    frontend=$!
    trap 'kill "$frontend" "$laravel" 2>/dev/null || true' EXIT TERM INT
    wait -n "$frontend" "$laravel"
    exit 1
fi

npm run build >/dev/null

# One Octane worker unless told otherwise, so every request runs in the same
# long-lived app: the strictest test for state leaking from one person's
# request to the next. E2E_OCTANE_WORKERS runs several at once, and
# E2E_OCTANE_MAX_REQUESTS replaces each after that many requests.
if [[ "${E2E_SERVER:-php}" == octane ]]; then
    exec php artisan octane:frankenphp --host=localhost --port="$PORT" \
        --workers="${E2E_OCTANE_WORKERS:-1}" --max-requests="${E2E_OCTANE_MAX_REQUESTS:-1000}"
fi

# PHP's own server, on 127.0.0.1 (the browser opens localhost); Laravel's
# router script finds index.php in the working directory.
export PHP_CLI_SERVER_WORKERS=4
cd public
exec php -S "127.0.0.1:$PORT" ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php
