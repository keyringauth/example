import type { ResolvedComponent } from '@inertiajs/react';

type PageModule = { default: ResolvedComponent };

const demoPages = import.meta.glob<PageModule>('./pages/**/*.tsx');
const pages = import.meta.glob<PageModule>('../pages/**/*.tsx');

/**
 * Inertia's page resolver in the monorepo (resources/js/app.tsx): a page in
 * resources/js/demo/pages stands in for the one of the same name in
 * resources/js/pages, so the demo's welcome page and dashboard replace the
 * plain ones a kit ships. Each demo page renders the plain one with its own
 * content inside, so the two share everything that isn't the demo.
 */
export async function resolveDemoPage(name: string) {
    const page =
        demoPages[`./pages/${name}.tsx`] ?? pages[`../pages/${name}.tsx`];

    if (!page) {
        throw new Error(`Page not found: ${name}`);
    }

    return (await page()).default;
}
