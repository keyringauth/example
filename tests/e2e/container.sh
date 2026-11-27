#!/usr/bin/env bash
# Runs the browser tests with the browser in Playwright's Docker image, the
# one CI's browser job runs in, so screenshots render as they do there: the
# same Chromium, fonts and libraries, to the pixel. The app still runs here
# (tests/e2e/serve.sh, as usual), and the browser reaches it over the host's
# network. Arguments go to `playwright test`:
#
#     tests/e2e/container.sh screenshots --update-snapshots=all
#     E2E_KIT=tanstack-start tests/e2e/container.sh screenshots
#
# The image's version is the installed @playwright/test's. It listens on
# 127.0.0.1 only (PW_SERVER_PORT, 3767 unless set), and is stopped when the
# tests end. Needs Docker, on Linux (--network host).
set -euo pipefail
cd "$(dirname "$0")/../.."

version=$(node -p "require('@playwright/test/package.json').version")
image="mcr.microsoft.com/playwright:v${version}-noble"
port="${PW_SERVER_PORT:-3767}"
name="keyring-e2e-browser-$$"

# The server is the installed Playwright's own, so it matches the client.
docker run --rm --detach --init --name "$name" --network host \
    --user "$(id -u):$(id -g)" --env HOME=/tmp \
    --volume "$PWD/node_modules:/work/node_modules:ro" --workdir /work \
    "$image" node node_modules/playwright/cli.js run-server --host 127.0.0.1 --port "$port" >/dev/null
trap 'docker stop "$name" >/dev/null 2>&1 || true' EXIT INT TERM

for _ in $(seq 1 50); do
    if (echo > "/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
        break
    fi

    sleep 0.2
done

PW_TEST_CONNECT_WS_ENDPOINT="ws://127.0.0.1:$port/" npx playwright test "$@"
