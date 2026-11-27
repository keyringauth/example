/**
 * Which kit the browser tests drive (E2E_KIT): "inertia-react", the app
 * Laravel serves, or a headless kit with Laravel behind it:
 * "tanstack-start" (TanStack Start) or "nuxt". The specs are the same for
 * every kit.
 */
const kits = ['inertia-react', 'tanstack-start', 'nuxt'] as const;

export const kit: (typeof kits)[number] =
    kits.find((name) => name === process.env.E2E_KIT) ?? 'inertia-react';

/** Whether the kit is a headless one, which Laravel serves no pages for. */
export const headless = kit !== 'inertia-react';

/** Where the browser opens the app: the kit's own server. */
export const port = headless ? 3765 : 8137;
export const baseURL = `http://localhost:${port}`;

/** Laravel, behind a headless kit's proxy. */
export const laravelPort = 8765;

/** "php" (PHP's own server) or "octane" (FrankenPHP workers). */
export const server = process.env.E2E_SERVER === 'octane' ? 'octane' : 'php';

/**
 * Everything else lives in .env.e2e, which serve.sh writes: Laravel loads it
 * instead of .env when APP_ENV is "e2e", under either server. (Octane clears
 * variables named in the env file, so plain overrides wouldn't survive.)
 */
export const env = { APP_ENV: 'e2e' };
