import { defineConfig, devices } from '@playwright/test';
import { baseURL, env, kit, laravelPort, port, server } from './tests/e2e/env';

/**
 * One kit per run, picked with E2E_KIT (tests/e2e/env.ts), since both serve
 * the same throwaway database: `npm run test:browser` for the Inertia kit,
 * `npm run test:browser:tanstack` for the TanStack one. Each is its own
 * project, so their screenshots are told apart in reports.
 */
export default defineConfig({
    testDir: 'tests/e2e',
    // One app and database, so one test at a time.
    workers: 1,
    retries: 0,
    reporter: process.env.CI ? 'github' : 'list',
    use: {
        baseURL,
        trace: 'retain-on-failure',
    },
    // Both kits compare against the same screenshots (tests/e2e/screenshots).
    snapshotPathTemplate: '{testDir}/screenshots/{arg}{ext}',
    expect: {
        toHaveScreenshot: {
            // Made in Playwright's image, as CI runs them
            // (tests/e2e/container.sh), so they match to the pixel. A few
            // pixels of room, for a CPU that rasterizes a curve a shade
            // differently, and no more: a page that drifts from the other
            // kit's, even by one control or one word, fails.
            maxDiffPixels: 50,
            threshold: 0.2,
            animations: 'disabled',
            caret: 'hide',
        },
    },
    projects: [{ name: kit, use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command: 'tests/e2e/serve.sh',
        url: `${baseURL}/login`,
        env: {
            ...env,
            PORT: String(port),
            LARAVEL_PORT: String(laravelPort),
            E2E_KIT: kit,
            E2E_SERVER: server,
        },
        timeout: 240_000,
        reuseExistingServer: false,
    },
});
