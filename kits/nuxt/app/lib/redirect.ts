import { navigateTo } from '#imports';

/**
 * Go to a path on this site from a route's middleware. On the server
 * that's a 302 straight away, with the address as it's given and the
 * cookies set so far: the browser then asks for that page itself, and the
 * server never renders (or reads from Laravel for) the page it's sent to
 * on the way. In the browser it's the router's navigation.
 */
export function redirectTo(href: string) {
    return navigateTo(href, { external: import.meta.server });
}
