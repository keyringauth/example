/**
 * The paths of the pages emailed links open, at Keyring's paths. Their
 * address holds the link's token or signature.
 */
const emailedLinks = [
    /^\/reset-password\/[^/]+$/,
    /^\/email\/verify\/[^/]+\/[^/]+$/,
    /^\/email-changes\/[^/]+\/[^/]+\/[^/]+$/,
    /^\/devices\/[^/]+\/report$/,
];

/** Whether a path (without its query) is a page an emailed link opens. */
export function isEmailedLink(pathname: string): boolean {
    return emailedLinks.some((pattern) => pattern.test(pathname));
}
