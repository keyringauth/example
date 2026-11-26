import type { ErrorComponentProps } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import AuthLayout from '@/layouts/auth-layout';

/**
 * What the pages emailed links open have in common. Their address holds a
 * token or a signature, so:
 *
 * - they're sent with the headers Keyring sends with its own: no Referer
 *   with what they load, never cached, never framed (each acts on one press
 *   of a button);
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

/** A bad or expired link: Laravel's 403, or its 404 for a used one. */
function EmailedLinkError({ error }: ErrorComponentProps) {
    return (
        <AuthLayout
            title="This link doesn’t work"
            description="It may have expired, or been used already."
        >
            <InputError
                className="text-center"
                message={error instanceof Error ? error.message : String(error)}
            />
        </AuthLayout>
    );
}
