/**
 * Runs this kit with the Laravel backend in headless mode, in one terminal:
 * Laravel's server, its queue worker and its log, and the TanStack Start
 * dev server. `npm run dev:tanstack` from the repository's root.
 *
 * FRONTEND_PORT (3765) and LARAVEL_PORT (8765) pick the ports. Laravel runs
 * with APP_FRONTEND=headless and APP_URL set to the frontend's address,
 * over whatever .env says, so the Inertia app's `composer dev` is
 * untouched. Both listen on this machine only, and Laravel trusts the
 * frontend's forwarded headers from loopback.
 */
import { concurrently } from 'concurrently';
import { fileURLToPath } from 'node:url';

const frontendPort = process.env.FRONTEND_PORT || '3765';
const laravelPort = process.env.LARAVEL_PORT || '8765';
const laravel = fileURLToPath(new URL('../../..', import.meta.url));
const kit = fileURLToPath(new URL('..', import.meta.url));

const backendEnv = {
    APP_FRONTEND: 'headless',
    APP_URL: `http://localhost:${frontendPort}`,
};

const { result } = concurrently(
    [
        {
            name: 'laravel',
            // --no-reload, or `serve` drops variables .env also sets.
            command: `php artisan serve --host=127.0.0.1 --port=${laravelPort} --no-reload`,
            cwd: laravel,
            env: backendEnv,
            prefixColor: '#93c5fd',
        },
        {
            name: 'queue',
            command: 'php artisan queue:listen --tries=1 --timeout=0',
            cwd: laravel,
            env: backendEnv,
            prefixColor: '#c4b5fd',
        },
        {
            name: 'logs',
            command: 'php artisan pail --timeout=0',
            cwd: laravel,
            env: backendEnv,
            prefixColor: '#fb7185',
        },
        {
            name: 'tanstack',
            command: `npx vp dev --port ${frontendPort} --strictPort`,
            cwd: kit,
            env: {
                LARAVEL_URL: `http://127.0.0.1:${laravelPort}`,
                FRONTEND_URL: `http://localhost:${frontendPort}`,
            },
            prefixColor: '#fdba74',
        },
    ],
    { killOthersOn: ['failure'], restartTries: 0 },
);

result.catch(() => process.exit(1));
