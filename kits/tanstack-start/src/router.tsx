import { createRouter } from '@tanstack/react-router';
import { configureKeyringRequests } from '@/keyring/requests';
import { routeTree } from './routeTree.gen';

export function getRouter() {
    // In the browser only: on the server it would be every visitor's.
    configureKeyringRequests();

    return createRouter({
        routeTree,
        scrollRestoration: true,
        // Each page loads what it shows from Laravel every time it's
        // visited, as an Inertia visit does, and never on hover: preloading
        // would read a page (and take its one-off notices) before the user
        // went there.
        defaultPreload: false,
        defaultStaleTime: 0,
    });
}
