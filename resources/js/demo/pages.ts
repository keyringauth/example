import type { ResolvedComponent } from '@inertiajs/react';

type PageModule = { default: ResolvedComponent };

const demoPages = import.meta.glob<PageModule>('./pages/**/*.tsx');
const pages = import.meta.glob<PageModule>('../pages/**/*.tsx');

/**
 * Inertia's page resolver in the monorepo (resources/js/app.tsx): a page in
 * resources/js/demo/pages stands in for the one of the same name in
 * resources/js/pages, so the demo's welcome page and dashboard replace the
 * plain ones a kit ships. Each demo page renders the plain one with its own
 * content inside, so the two share everything that isn't the demo, the
 * plain page's layout included: a demo page without a layout of its own
 * gets that one. With VITE_DEMO=false, the plain pages are the only ones.
 */
export async function resolveDemoPage(name: string) {
    // The browser tests build without the demo (VITE_DEMO=false), so every
    // kit shows the same pages there.
    const demoPage =
        import.meta.env.VITE_DEMO === 'false'
            ? undefined
            : demoPages[`./pages/${name}.tsx`];
    const page = pages[`../pages/${name}.tsx`];

    if (!demoPage) {
        if (!page) {
            throw new Error(`Page not found: ${name}`);
        }

        return (await page()).default;
    }

    const component = (await demoPage()).default;

    if (component.layout === undefined && page) {
        component.layout = (await page()).default.layout;
    }

    return component;
}
