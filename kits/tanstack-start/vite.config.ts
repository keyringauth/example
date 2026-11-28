import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, searchForWorkspaceRoot } from 'vite-plus';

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

export default defineConfig({
    plugins: [
        // Tests sit beside the routes they cover, and aren't routes.
        tanstackStart({ router: { routeFileIgnorePattern: '\\.test\\.' } }),
        react(),
        tailwindcss(),
    ],
    resolve: {
        alias: [
            { find: '@', replacement: resolve(root, 'src') },
            // @monorepo-only:start
            // The shared components (packages/ui-react) import Keyring's
            // helpers from its Inertia entry, as the Inertia app does. Here
            // that's src/keyring/client.ts: the headless entry, which has
            // the same helpers. The export imports that file instead.
            {
                find: /^@keyringjs\/keyring\/react$/,
                replacement: resolve(root, 'src/keyring/client.ts'),
            },
            // @monorepo-only:end
        ],
        // One React, and one Keyring, whichever package imports them (a
        // linked Keyring brings its own node_modules).
        dedupe: ['react', 'react-dom', '@keyringjs/keyring'],
    },
    server: {
        port,
        strictPort: true,
        fs: {
            allow: [searchForWorkspaceRoot(root), ...keyringPackage()],
        },
    },
    preview: {
        port,
        strictPort: true,
    },
    ssr: {
        // Bundled, so the dedupe above applies on the server too.
        noExternal: [
            '@keyringjs/keyring',
            '@keyringjs/ui-react', // @monorepo-only
        ],
    },
    test: {
        include: [
            'src/**/*.test.{ts,tsx}',
            '../../packages/ui-react/src/**/*.test.{ts,tsx}', // @monorepo-only
        ],
    },
    // `npm run check`, with the same rules as the backend's.
    // In the monorepo, the root's config runs it instead. // @monorepo-only
    lint: {
        ignorePatterns: [
            'node_modules/**',
            'dist/**',
            '.tanstack/**',
            'src/routeTree.gen.ts',
            'src/components/ui/*',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },
    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        ignorePatterns: [
            'dist/**',
            '.tanstack/**',
            'src/routeTree.gen.ts',
            'src/components/ui/*',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'src/styles.css',
        },
    },
});
