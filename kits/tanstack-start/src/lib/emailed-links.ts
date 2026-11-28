/**
 * The paths of the pages emailed links open, at Keyring's paths. Their
 * address holds the link's token or signature. Matched whatever their case,
 * as the router matches its routes.
 */
const emailedLinks = [
    /^\/reset-password\/[^/]+$/i,
    /^\/email\/verify\/[^/]+\/[^/]+$/i,
    /^\/email-changes\/[^/]+\/[^/]+\/[^/]+$/i,
    /^\/devices\/[^/]+\/report$/i,
];

/**
 * Whether a path (without its query) is a page an emailed link opens, with
 * or without a trailing slash, which the router opens the page with too.
 */
export function isEmailedLink(pathname: string): boolean {
    const path = pathname.replace(/\/+$/, '');

    return emailedLinks.some((pattern) => pattern.test(path));
}
