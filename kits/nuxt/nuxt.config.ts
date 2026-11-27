import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';

const root = dirname(fileURLToPath(import.meta.url));

/** Where the dev server listens: localhost:3000, or FRONTEND_PORT. */
const port = Number(process.env.FRONTEND_PORT) || 3000;

/**
 * Where @keyringjs/keyring really is. Linked to a local checkout while
 * working on Keyring itself (see the README), it's outside this workspace,
 * and Vite only serves files it's allowed to.
 */
function keyringPackage(): string[] {
    for (let dir = root; dir !== dirname(dir); dir = dirname(dir)) {
        const found = resolve(dir, 'node_modules/@keyringjs/keyring');

        if (existsSync(found)) {
            return [realpathSync(found)];
        }
    }

    return [];
}

/**
 * The pages emailed links open: their address holds the link's token or
 * signature (app/keyring/emailed-link.ts). Rendered in the browser only,
 * so the request that checks the link comes from the user's own address,
 * and sent with the headers Keyring sends with its own.
 */
const emailedLink = {
    ssr: false,
    headers: {
        'referrer-policy': 'no-referrer',
        'cache-control': 'no-store',
        'x-frame-options': 'DENY',
    },
};

export default defineNuxtConfig({
    compatibilityDate: '2026-11-01',
    devtools: { enabled: false },
    telemetry: false,
    // Imported where they're used, as the shared components are.
    components: { dirs: [] },
    css: ['~/styles.css'],
    app: {
        head: {
            htmlAttrs: { lang: 'en' },
            bodyAttrs: { class: 'font-sans antialiased' },
            meta: [
                {
                    name: 'viewport',
                    content: 'width=device-width, initial-scale=1',
                },
            ],
            link: [
                { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
                { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
                { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
            ],
        },
    },
    // Never cache a page: each is rendered with one visitor's session. No
    // swr or isr rule, here or in a CDN in front.
    routeRules: {
        '/reset-password/*': emailedLink,
        '/email/verify/*/*': emailedLink,
        '/email-changes/*/*/*': emailedLink,
        '/devices/*/report': emailedLink,
    },
    // Composables keep the request they're for across an await, on the
    // server: what one visitor's page reads is never another's.
    experimental: {
        asyncContext: true,
    },
    alias: {
        // @monorepo-only:start
        // The shared components (packages/ui-vue) import Keyring's helpers
        // from its Inertia entry, as an Inertia app would. Here that's
        // app/keyring/client.ts: the headless entry, which has the same
        // helpers. The export imports that file instead.
        '@keyringjs/keyring/vue': resolve(root, 'app/keyring/client.ts'),
        // @monorepo-only:end
    },
    devServer: {
        host: 'localhost',
        port,
    },
    vite: {
        plugins: [tailwindcss()],
        resolve: {
            // One Vue, and one Keyring, whichever package imports them (a
            // linked Keyring brings its own node_modules).
            dedupe: ['vue', '@keyringjs/keyring'],
        },
        server: {
            // Nuxt already allows this workspace.
            fs: { allow: keyringPackage() },
        },
    },
    build: {
        // Bundled, so the dedupe above applies on the server too.
        transpile: [
            '@keyringjs/keyring',
            '@keyringjs/ui-vue', // @monorepo-only
        ],
    },
    hooks: {
        // Nuxt's error handler renders app/error.vue, and leaves a request
        // that asks for JSON to the next: server/error.ts, before Nitro's
        // own, which would say whatever host X-Forwarded-Host gave.
        'nitro:config'(config) {
            config.errorHandler = [
                ...[config.errorHandler ?? []].flat(),
                resolve(root, 'server/error.ts'),
            ];
        },
    },
    nitro: {
        preset: 'node-server',
        typescript: {
            tsConfig: {
                compilerOptions: { noUncheckedIndexedAccess: false },
            },
        },
    },
    typescript: {
        strict: true,
        tsConfig: {
            compilerOptions: { noUncheckedIndexedAccess: false },
        },
    },
});
