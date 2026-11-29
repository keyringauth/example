/**
 * The pages emailed links open, at Keyring's paths, as Nitro's route rules
 * match them (`*` is one segment): nuxt.config.ts gives each these pages'
 * route rules (rendered in the browser only, `Referrer-Policy:
 * no-referrer`). Their address holds the link's token or signature.
 */
export const emailedLinkRoutes = [
    '/reset-password/*',
    '/email/verify/*/*',
    '/email-changes/*/*/*',
    '/devices/*/report',
] as const;

/**
 * The same, matched whatever their case, as Vue Router matches the routes
 * (and Nuxt the route rules).
 */
const emailedLinks = emailedLinkRoutes.map(
    (route) => new RegExp(`^${route.replaceAll('*', '[^/]+')}$`, 'i'),
);

/**
 * Whether a path (without its query) is a page an emailed link opens, with
 * or without a trailing slash, which the router opens the page with too.
 */
export function isEmailedLink(pathname: string): boolean {
    const path = pathname.replace(/\/+$/, '');

    return emailedLinks.some((pattern) => pattern.test(path));
}
