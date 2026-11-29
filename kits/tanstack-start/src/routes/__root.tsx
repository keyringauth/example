import {
    createRootRoute,
    HeadContent,
    notFound,
    Outlet,
    rootRouteId,
    Scripts,
} from '@tanstack/react-router';
import { useEffect, type ReactNode } from 'react';
import { TooltipProvider } from '@keyringjs/ui-react/tooltip';
import { initializeTheme } from '@keyringjs/ui-react/hooks/use-appearance';
import { Toaster } from '@/components/toaster';
import { loadMe, type Me } from '@/lib/me';
import { RouterAdapter } from '@/lib/router-adapter';
import { title } from '@/lib/title';
import styles from '@/styles.css?url';

/**
 * Before the page paints: dark mode from the appearance the user chose
 * (use-appearance keeps it in localStorage), or the system's.
 */
const themeScript = `(function () {
    try {
        var appearance = localStorage.getItem('appearance') || 'system';
        var dark = appearance === 'dark' || (appearance === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.classList.toggle('dark', dark);
        document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    } catch (e) {}
})();`;

export const Route = createRootRoute({
    // Every page, on the server and in the browser, starts with /api/me:
    // who's signed in, for the layouts and the guards. A path no route
    // matches at all (a scanner's /wp-login.php) is a 404 at once, without
    // a read from Laravel, or a session row with the database driver, for
    // each one.
    beforeLoad: async ({ matches }) => {
        if (matches.every((match) => match.routeId === rootRouteId)) {
            throw notFound();
        }

        return { me: await loadMe() };
    },
    head: ({ match }) => ({
        meta: [
            { charSet: 'utf-8' },
            {
                name: 'viewport',
                content: 'width=device-width, initial-scale=1',
            },
            { title: title(undefined, match.context) },
        ],
        links: [
            { rel: 'stylesheet', href: styles },
            { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
            { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
            { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        ],
    }),
    shellComponent: RootDocument,
    component: Root,
});

function Root() {
    useEffect(() => initializeTheme(), []);

    // Not loaded for a path no route matches (beforeLoad above): that's
    // only the not-found page, which needs nothing from Laravel.
    const loaded = Route.useRouteContext({
        select: (context) => (context as { me?: Me }).me !== undefined,
    });

    if (!loaded) {
        return <Outlet />;
    }

    return (
        <RouterAdapter>
            <TooltipProvider delayDuration={0}>
                <Outlet />
                <Toaster />
            </TooltipProvider>
        </RouterAdapter>
    );
}

function RootDocument({ children }: { children: ReactNode }) {
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: themeScript }} />
                <style>{`html { background-color: #ffffff; } html.dark { background-color: #17181c; }`}</style>
                <HeadContent />
            </head>
            <body className="font-sans antialiased">
                {children}
                <Scripts />
            </body>
        </html>
    );
}
