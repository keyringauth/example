import { existsSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, searchForWorkspaceRoot } from 'vite-plus';

const root = dirname(fileURLToPath(import.meta.url));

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
    plugins: [tanstackStart(), react(), tailwindcss()],
    resolve: {
        alias: { '@': resolve(root, 'src') },
        // One React, whichever package imports it (a linked Keyring brings
        // its own node_modules).
        dedupe: ['react', 'react-dom'],
    },
    server: {
        port: 3765,
        strictPort: true,
        fs: {
            allow: [searchForWorkspaceRoot(root), ...keyringPackage()],
        },
    },
    preview: {
        port: 3765,
        strictPort: true,
    },
    ssr: {
        // Bundled, so the dedupe above applies on the server too.
        noExternal: ['@keyringjs/keyring', '@keyringjs/ui-react'],
    },
    test: {
        include: ['src/**/*.test.{ts,tsx}'],
    },
});
