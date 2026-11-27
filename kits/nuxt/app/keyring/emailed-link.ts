/**
 * What the pages emailed links open have in common. Their address holds a
 * token or a signature, so:
 *
 * - they're sent with `Referrer-Policy: no-referrer` and
 *   `Cache-Control: no-store`, on top of the security headers every page
 *   gets (server/lib/security-headers.ts): their route rules in
 *   nuxt.config.ts;
 * - they render in the browser only (`ssr: false`, the same rules), so the
 *   request that checks the link comes from the user's own address, which
 *   their rate limit counts, and this server never asks Laravel for it;
 * - a link that doesn't load shows EmailedLinkError, in place of the page.
 *
 * Keep analytics, session replay and error reporters off these pages: they
 * read location.href themselves, and send it on.
 */

/**
 * Laravel's answers that mean the link itself is no good: a bad or expired
 * signature (403), or a token that's been used or never existed (404, 410).
 */
export const badLink = [403, 404, 410];
