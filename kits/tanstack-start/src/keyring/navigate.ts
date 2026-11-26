import {
    destination,
    KeyringRequestError,
    type Destination,
} from '@keyringjs/keyring/react-headless';
import { redirect, useRouter } from '@tanstack/react-router';
import type { LaravelAnswer } from '@/lib/laravel';
import { localPath } from '@/lib/local-path';
import { rememberAlerts, setNotice } from './notices';

/**
 * This frontend's route for each of Keyring's pages. Laravel's routes have
 * no prefix here, so these are Keyring's own paths. The pages emailed links
 * open (reset-password, email-verification, email-change, device-report)
 * are at Keyring's paths too, but nothing navigates to them: their links
 * carry a token.
 */
export const pages: Record<string, string> = {
    login: '/login',
    register: '/register',
    'forgot-password': '/forgot-password',
    'verify-email': '/email/verify',
    challenge: '/login/challenge',
    confirm: '/confirm',
};

const HOME = '/dashboard';

/** Where to go for a Destination: a path on this site, or a full URL. */
export type Target = { href: string; external: boolean };

/**
 * Where an answer sends the browser, from the page at `here` (a path, its
 * query included), following Keyring's "Where Each Answer Goes": signed in
 * or confirmed goes back to ?redirect= (or the dashboard), then `page`,
 * then `redirect`.
 */
export function targetFor(to: Destination, here: string): Target | null {
    const back = localPath(
        new URLSearchParams(here.split('?')[1] ?? '').get('redirect'),
    );

    if (to.status === 'authenticated') {
        return { href: back ?? HOME, external: false };
    }

    if (to.page && pages[to.page]) {
        // Step-up, and a guest's 401, come back here afterwards. Anything
        // else only carries `redirect` on, never the rest of this page's
        // query, such as a signed link's `signature`.
        // Except `sign-in-to-verify`: Keyring keeps that verification link
        // in the session, and signing in verifies the address, so its
        // signature needn't ride along in the login page's address.
        const next =
            to.status === 'sign-in-to-verify'
                ? undefined
                : to.page === 'confirm' || to.httpStatus === 401
                  ? here
                  : back;

        return {
            href: next
                ? `${pages[to.page]}?${new URLSearchParams({ redirect: next })}`
                : pages[to.page],
            external: false,
        };
    }

    if (to.redirect) {
        // enrollment_url and password_change_url are this frontend's pages,
        // and `home` with ?verified=1 after a verification link. Laravel's
        // own URLs (under /backend) are never where the browser goes.
        const url = new URL(to.redirect, 'http://frontend.invalid');

        if (
            url.pathname === '/backend' ||
            url.pathname.startsWith('/backend/')
        ) {
            return null;
        }

        return { href: url.pathname + url.search, external: false };
    }

    return null;
}

/**
 * Keep what an answer says for the page it sends the user to: a status's
 * message ("check your email", "you've been signed out"), the reason a sign
 * in ran out, and a sign in's "was this you?" alerts.
 */
export async function carryOver(to: Destination): Promise<void> {
    if (to.status === 'authenticated') {
        rememberAlerts(to.answer.alerts);

        return;
    }

    const errors: Record<string, unknown> = to.answer.errors ?? {};
    const reason = Object.values(errors).flat()[0];

    if (to.httpStatus === 422 && typeof reason === 'string') {
        await setNotice({ message: reason, error: true });
    } else if (
        to.status !== null &&
        typeof to.answer.message === 'string' &&
        (to.httpStatus === null || to.httpStatus === 401)
    ) {
        await setNotice({ message: to.answer.message });
    }
}

/**
 * The navigate callback Keyring's headless hooks take, for TanStack Router:
 * a 202 challenge, a 423 from any request (to confirm and back), a 401, a
 * status that sends the user on, and a completed sign in.
 */
export function useKeyringNavigate() {
    const router = useRouter();

    return async (to: Destination) => {
        const target = targetFor(to, router.state.location.href);

        await carryOver(to);

        if (target === null) {
            return;
        }

        if (target.external) {
            window.location.assign(target.href);

            return;
        }

        // Full paths, a query string included, so `href` rather than `to`.
        await router.navigate({ href: target.href });
    };
}

/**
 * For a route's loader: carry on with Laravel's answer when it worked, and
 * otherwise go where it says, as a redirect TanStack Router follows on the
 * server and in the browser alike. A 403 for an unverified address, which
 * names no page, goes to the verify-email page.
 */
export async function follow(
    answer: LaravelAnswer,
    here: string,
): Promise<LaravelAnswer> {
    if (answer.ok) {
        // A page answers with its props. Anything else that worked is a
        // status that sends the user on, such as `email-verified` from a
        // verification link that's already been used.
        const to =
            answer.data.page === undefined ? destination(answer.data) : null;
        const target = to ? targetFor(to, here) : null;

        if (to === null || target === null) {
            return answer;
        }

        await carryOver(to);

        throw redirect({ href: target.href });
    }

    const to =
        destination(
            new KeyringRequestError(
                answer.status,
                String(answer.data.message ?? 'Request failed'),
                answer.data.errors ?? {},
                answer.data,
            ),
        ) ??
        (answer.status === 403 &&
        answer.data.message === 'Your email address is not verified.'
            ? {
                  page: 'verify-email',
                  redirect: null,
                  status: null,
                  httpStatus: 403,
                  answer: answer.data,
              }
            : null);
    const target = to ? targetFor(to, here) : null;

    if (to === null || target === null) {
        throw new Error(
            String(answer.data.message ?? `Laravel answered ${answer.status}.`),
        );
    }

    await carryOver(to);

    throw redirect({ href: target.href });
}
