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

const emailedLinks = emailedLinkRoutes.map(
    (route) => new RegExp(`^${route.replaceAll('*', '[^/]+')}$`),
);

/** Whether a path (without its query) is a page an emailed link opens. */
export function isEmailedLink(pathname: string): boolean {
    return emailedLinks.some((pattern) => pattern.test(pathname));
}
