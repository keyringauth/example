import type { ErrorComponentProps } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { LaravelError } from './navigate';

/**
 * What the pages emailed links open have in common. Their address holds a
 * token or a signature, so:
 *
 * - they're sent with `Referrer-Policy: no-referrer` and
 *   `Cache-Control: no-store`, on top of the security headers every page
 *   gets (server/security-headers.ts);
 * - they load in the browser only (`ssr: false`), so the request that
 *   checks the link comes from the user's own address, which their rate
 *   limit counts, and this server never asks Laravel for it.
 *
 * Keep analytics, session replay and error reporters off these pages: they
 * read location.href themselves, and send it on.
 */
export const emailedLink = {
    ssr: false,
    headers: () => ({
        'referrer-policy': 'no-referrer',
        'cache-control': 'no-store',
        'x-frame-options': 'DENY',
    }),
    errorComponent: EmailedLinkError,
} as const;

/**
 * Laravel's answers that mean the link itself is no good: a bad or expired
 * signature (403), or a token that's been used or never existed (404, 410).
 */
const badLink = [403, 404, 410];

/**
 * A link that doesn't work, or a page that couldn't load for some other
 * reason (no answer, too many attempts, a server error), which isn't the
 * link's fault: trying again later may well work.
 */
function EmailedLinkError({ error }: ErrorComponentProps) {
    const status = error instanceof LaravelError ? error.status : null;
    const message = error instanceof Error ? error.message : String(error);

    if (status !== null && badLink.includes(status)) {
        return (
            <AuthLayout
                title="This link doesn’t work"
                description="It may have expired, or been used already."
            >
                <InputError className="text-center" message={message} />
            </AuthLayout>
        );
    }

    return (
        <AuthLayout
            title="Something went wrong"
            description="This page couldn’t load. Try again in a moment."
        >
            {status === 429 && (
                <InputError className="text-center" message={message} />
            )}
        </AuthLayout>
    );
}
