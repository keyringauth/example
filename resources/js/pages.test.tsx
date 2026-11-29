import type { Page } from '@inertiajs/core';
import { createInertiaApp } from '@inertiajs/react';
import type { ResolvedComponent } from '@inertiajs/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vite-plus/test';
import { vi } from 'vite-plus/test'; // @monorepo-only
import { TooltipProvider } from '@keyringjs/ui-react/tooltip';
import { pageLayout } from '@/layouts/page-layout';

vi.mock('@keyringjs/ui-react/adapter', () => import('@inertiajs/react')); // @monorepo-only (the shared components' router: Inertia's own, as in the export)
const pages = import.meta.glob<{ default: ResolvedComponent }>(
    './pages/**/*.tsx',
);

const user = {
    id: 1,
    name: 'Test User',
    email: 'test@example.com',
    email_verified_at: '2026-01-01T00:00:00.000000Z',
    created_at: '2026-01-01T00:00:00.000000Z',
    updated_at: '2026-01-01T00:00:00.000000Z',
};

/**
 * One page as the server would send it, rendered to HTML with the layout
 * app.tsx gives it (and the providers it wraps every page in).
 */
async function render(
    component: string,
    url: string,
    signedIn: boolean,
): Promise<string> {
    const page: Page = {
        component,
        url,
        version: null,
        props: {
            errors: {},
            name: 'Laravel',
            auth: { user: signedIn ? user : null },
            status: null,
            statusMessage: null,
            keyringAlerts: [],
            replaceRecoveryCodes: false,
            sidebarOpen: true,
        },
        rescuedProps: [],
        flash: {},
        rememberedState: {},
    } as unknown as Page;

    const { body } = await createInertiaApp({
        page,
        render: renderToString,
        setup: ({ App, props }) => (
            <TooltipProvider delayDuration={0}>
                <App {...props} />
            </TooltipProvider>
        ),
        resolve: async (name) => {
            const module = pages[`./pages/${name}.tsx`];

            if (!module) {
                throw new Error(`Page not found: ${name}`);
            }

            return (await module()).default;
        },
        layout: pageLayout,
    });

    return body;
}

// The welcome page and the dashboard, as the app ships them.
// @monorepo-only (The demo puts its own content inside them, so only these tests render them without it.)
describe('the plain pages', () => {
    test('the welcome page has its own header and the welcome', async () => {
        const html = await render('welcome', '/', false);

        expect(html).toContain('Log in');
        expect(html).toContain('Register');
        expect(html).not.toContain('data-sidebar');
    });

    test('the dashboard is in the app layout, with its breadcrumbs and placeholders', async () => {
        const html = await render('dashboard', '/dashboard', true);

        expect(html).toContain('data-sidebar');
        expect(html).toMatch(
            /aria-label="breadcrumb".*aria-current="page"[^>]*>Dashboard</,
        );
        expect(html).toContain('aspect-video');
    });
});
