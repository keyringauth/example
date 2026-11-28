import {
    destination,
    KeyringRequestError,
    type Destination,
} from '@keyringjs/keyring/vue-headless';
import { useRouter } from 'vue-router';
import { isEmailedLink } from '~/lib/emailed-links';
import type { LaravelAnswer } from '~/lib/laravel';
import { localPath } from '~/lib/local-path';
import {
    forgetIntended,
    getSignedInUser,
    rememberAlerts,
    setIntended,
    setNotice,
    type Hold,
} from './notices';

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

/**
 * The route for one of Keyring's pages, by its name, or undefined: only
 * `pages`' own names count, never one an object has from its prototype
 * (`constructor`, `__proto__`), whatever an answer says.
 */
export function pagePath(name: string | null | undefined): string | undefined {
    return typeof name === 'string' && Object.hasOwn(pages, name)
        ? pages[name]
        : undefined;
}

const HOME = '/dashboard';

/** The statuses of the 403s that hold a user on Settings → Security. */
const holds: string[] = ['enroll-first', 'change-password'] satisfies Hold[];

/**
 * A failed read from Laravel that a route's loader can't go on from, with
 * the status Laravel answered (null when nothing answered).
 */
export class LaravelError extends Error {
    constructor(
        message: string,
        public status: number | null,
    ) {
        super(message);
    }
}

/**
 * Where a route's middleware sends the browser instead of showing the
 * page: follow() throws it, and the middleware goes there with
 * navigateTo(), on the server and in the browser alike.
 */
export class Redirect {
    constructor(public href: string) {}
}

/**
 * Where an answer sends the browser, as a path on this site, from the page
 * at `here` (a path, its query included), following Keyring's "Where Each
 * Answer Goes": signed in or confirmed goes back to ?redirect= (or the
 * dashboard), then `page`, then `redirect`. Null: stay put.
 */
export function targetFor(to: Destination, here: string): string | null {
    const back = localPath(
        new URLSearchParams(here.split('?')[1] ?? '').get('redirect'),
    );

    if (to.status === 'authenticated') {
        return back ?? HOME;
    }

    const page = pagePath(to.page);

    if (page) {
        const next = comeBackTo(to, here, back);

        return next
            ? `${page}?${new URLSearchParams({ redirect: next })}`
            : page;
    }

    if (to.redirect) {
        // enrollment_url and password_change_url are this frontend's pages,
        // and `home` with ?verified=1 after a verification link. Only their
        // path is followed, and Laravel's own URLs (under /backend) never.
        const url = new URL(to.redirect, 'http://frontend.invalid');
        const path = localPath(url.pathname + url.search);

        if (
            path === undefined ||
            url.pathname === '/backend' ||
            url.pathname.startsWith('/backend/')
        ) {
            return null;
        }

        return path;
    }

    return null;
}

/**
 * Where to come back to once the page an answer names is done with.
 * Step-up, and a guest's 401, come back here. Anything else only carries
 * `redirect` on, never the rest of this page's query.
 *
 * Except from a page an emailed link opened, whose address holds the link's
 * token or signature: that never rides along in another page's address.
 * Signing in after `sign-in-to-verify` verifies the address anyway, since
 * Keyring keeps that link in the session.
 */
function comeBackTo(
    to: Destination,
    here: string,
    back: string | undefined,
): string | undefined {
    if (isEmailedLink(here.split('?')[0])) {
        return undefined;
    }

    return to.page === 'confirm' || to.httpStatus === 401 ? here : back;
}

/**
 * Keep what an answer says for the page it sends the user to: a status's
 * message ("check your email", "you've been signed out"), why a hold
 * sends the user to Settings → Security, the reason a sign in ran out, and
 * a sign in's "was this you?" alerts. A hold also keeps `here`, the page it
 * kept the user from, for `user` (the signed-in user's id) to carry on to
 * once it's lifted (keyring/client.ts, lib/router-adapter.ts). In the
 * browser, `user` defaults to the one signed in in this tab. A session
 * Keyring has ended forgets that page.
 */
export async function carryOver(
    to: Destination,
    here?: string,
    user: number | null | undefined = getSignedInUser(),
): Promise<void> {
    if (
        here !== undefined &&
        typeof user === 'number' &&
        to.httpStatus === 403 &&
        holds.includes(to.status ?? '')
    ) {
        const path = localPath(here);

        if (
            path !== undefined &&
            !isEmailedLink(path.split('?')[0]) &&
            path.split('?')[0] !== '/settings/security'
        ) {
            await setIntended({ path, user, hold: to.status as Hold });
        }
    }

    if (to.status === 'signed-out') {
        await forgetIntended();
    }

    if (to.status === 'authenticated') {
        rememberAlerts(to.answer.alerts);

        return;
    }

    const errors: Record<string, unknown> = to.answer.errors ?? {};
    const reason = Object.values(errors).flat()[0];
    const message =
        typeof to.answer.message === 'string' ? to.answer.message : null;

    if (to.httpStatus === 422 && typeof reason === 'string') {
        await setNotice({ message: reason, error: true });
    } else if (
        to.status !== null &&
        message !== null &&
        (to.httpStatus === null ||
            to.httpStatus === 401 ||
            (to.httpStatus === 403 && holds.includes(to.status)))
    ) {
        await setNotice({ message, status: to.status });
    }
}

/**
 * The navigate callback Keyring's headless hooks take, for Vue Router: a
 * 202 challenge, a 423 from any request (to confirm and back), a 401, a
 * status that sends the user on, and a completed sign in.
 */
export function useKeyringNavigate() {
    const router = useRouter();

    return async (to: Destination) => {
        const here = router.currentRoute.value.fullPath;
        const target = targetFor(to, here);

        await carryOver(to, here);

        if (target !== null) {
            await router.push(target);
        }
    };
}

/**
 * For a route's middleware: carry on with Laravel's answer when it's a
 * page (it has `props`), and otherwise go where it says, as a Redirect the
 * middleware follows on the server and in the browser alike. A 403 for an
 * unverified address, which names no page, goes to the verify-email page.
 * An answer that goes nowhere and isn't a page throws a LaravelError.
 * `user` is the signed-in user's id, from /api/me, which a hold keeps the
 * page for (carryOver()).
 */
export async function follow(
    answer: LaravelAnswer,
    here: string,
    user?: number | null,
): Promise<LaravelAnswer> {
    if (answer.ok && typeof answer.data.props === 'object') {
        return answer;
    }

    const to = answer.ok
        ? destination(answer.data)
        : (destination(
              new KeyringRequestError(
                  answer.status,
                  String(answer.data.message ?? 'Request failed'),
                  answer.data.errors ?? {},
                  answer.data,
              ),
          ) ?? unverified(answer));
    const target = to ? targetFor(to, here) : null;

    if (to === null || target === null) {
        if (answer.ok) {
            return answer;
        }

        throw new LaravelError(
            String(answer.data.message ?? `Laravel answered ${answer.status}.`),
            answer.status,
        );
    }

    await carryOver(to, here, user);

    throw new Redirect(target);
}

/** Laravel's own 403 for a signed-in user whose address isn't verified. */
function unverified(answer: LaravelAnswer): Destination | null {
    return answer.status === 403 &&
        answer.data.message === 'Your email address is not verified.'
        ? {
              page: 'verify-email',
              redirect: null,
              status: null,
              httpStatus: 403,
              answer: answer.data,
          }
        : null;
}
