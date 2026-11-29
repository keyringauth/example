import { resolve } from 'node:path';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite-plus';

const root = import.meta.dirname;

/**
 * For Vite+'s own commands: `npm test` (Vitest), and `npm run check` (lint
 * and format). Nuxt builds and serves the app with its own Vite config,
 * from nuxt.config.ts.
 */
/**
 * Whether code runs on the server or in the browser, as Nuxt's
 * `import.meta.server` and `import.meta.client` say, decided by each test
 * as it runs (renderAsServer() in test/nuxt.ts), not once for them all.
 * Likewise `import.meta.dev`, whether it's `nuxt dev` rather than a
 * production build: `nuxt dev` unless a test says otherwise (buildForDev()).
 */
const serverOrBrowser = {
    name: 'server-or-browser',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
        if (id.includes('/node_modules/') || !code.includes('import.meta.')) {
            return null;
        }

        return code
            .replaceAll(
                'import.meta.server',
                '(globalThis.__NUXT_TEST_SERVER__ === true)',
            )
            .replaceAll(
                'import.meta.client',
                '(globalThis.__NUXT_TEST_SERVER__ !== true)',
            )
            .replaceAll(
                'import.meta.dev',
                '(globalThis.__NUXT_TEST_DEV__ !== false)',
            );
    },
};

export default defineConfig({
    plugins: [serverOrBrowser, vue()],
    resolve: {
        alias: [
            { find: /^~\//, replacement: `${resolve(root, 'app')}/` },
            // What Nuxt gives the app, without Nuxt (test/nuxt.ts).
            {
                find: /^#(imports|components|app)$/,
                replacement: resolve(root, 'test/nuxt.ts'),
            },
            // @monorepo-only:start
            {
                find: /^@keyringjs\/keyring\/vue$/,
                replacement: resolve(root, 'app/keyring/client.ts'),
            },
            // @monorepo-only:end
        ],
        dedupe: ['vue', '@keyringjs/keyring'],
    },
    test: {
        include: [
            'app/**/*.test.ts',
            'server/**/*.test.ts',
            '../../packages/ui-vue/src/**/*.test.ts', // @monorepo-only
        ],
    },
    // `npm run check`, with the same rules as the backend's.
    // In the monorepo, the root's config runs it instead. // @monorepo-only
    lint: {
        ignorePatterns: [
            'node_modules/**',
            '.nuxt/**',
            '.output/**',
            'app/components/ui/**',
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
        ignorePatterns: ['.nuxt/**', '.output/**', 'app/components/ui/**'],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'app/styles.css',
        },
    },
});
