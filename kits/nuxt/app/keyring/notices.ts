import { onMounted, readonly, ref, shallowRef, type Ref } from 'vue';
import { useRequestEvent } from '#imports';

/**
 * What the Inertia app reads from the session after a redirect, a headless
 * frontend carries to the next page itself:
 *
 * - a notice: Keyring's message for whatever sent the user on, such as
 *   "check your email" after registering, "you've been signed out", why a
 *   hold sends them to Settings → Security, or the reason a sign in ran
 *   out. Kept in a short-lived cookie, so it survives a redirect from the
 *   server as well as one in the browser, and shown once by the page that
 *   reads it.
 * - the page a hold kept the user from: Keyring's `continue`, which it
 *   only gives a page it served, so this frontend keeps it itself, in a
 *   cookie, as Laravel keeps the intended URL in its session. It's kept for
 *   an hour, for that user and that hold only, and forgotten when the
 *   session ends. Taken once a second factor, or a new password, lifts the
 *   hold.
 * - the "was this you?" alerts of a sign in, from the answer that
 *   completed it (`to.answer.alerts`). Only ever in the browser, since sign
 *   ins are, so kept in memory until a page shows them, or the user signs
 *   out.
 *
 * On the server, where one process renders every visitor's page, the
 * cookies are read from and written to the request being rendered, and
 * nothing is kept in this module: what's kept here in memory (the alerts,
 * who's signed in) only ever changes in the browser.
 */

export type Notice = {
    message: string;
    /** The status it came with, such as `enroll-first`. */
    status?: string;
    /** A reason something failed, such as a sign in that ran out. */
    error?: boolean;
};

/**
 * The cookie's name. Over HTTPS it's Secure, with the `__Host-` prefix,
 * so only this origin can set it, for every path.
 */
export function noticeCookie(secure: boolean): string {
    return secure ? '__Host-keyring_notice' : 'keyring_notice';
}

/** The intended page's cookie, named like the notice's. */
export function intendedCookie(secure: boolean): string {
    return secure ? '__Host-keyring_intended' : 'keyring_intended';
}

/**
 * Set one of this frontend's cookies, from the server for the request it's
 * rendering, or in the browser. A `maxAge` of 0 forgets it.
 */
async function writeCookie(
    name: (secure: boolean) => string,
    value: string,
    maxAge: number,
    { onlyIfSet = false } = {},
): Promise<void> {
    if (import.meta.server) {
        const event = useRequestEvent();

        if (!event) {
            return;
        }

        const { getCookie, setCookie } = await import('h3');
        const { proxyOptions } = await import('../../server/lib/config');
        const { incomingUrl } = await import('../../server/lib/incoming');
        const secure =
            (proxyOptions().frontendOrigin ?? incomingUrl(event)).protocol ===
            'https:';

        if (onlyIfSet && getCookie(event, name(secure)) === undefined) {
            return;
        }

        setCookie(event, name(secure), value, {
            path: '/',
            maxAge,
            sameSite: 'lax',
            secure,
        });

        return;
    }

    const secure = window.location.protocol === 'https:';

    document.cookie = `${name(secure)}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/** A cookie of this frontend's, in the browser. */
function readCookie(name: (secure: boolean) => string): string | null {
    const match = document.cookie.match(
        new RegExp(
            `(?:^|;\\s*)${name(window.location.protocol === 'https:')}=([^;]*)`,
        ),
    );

    return match ? match[1] : null;
}

/** Keep a notice for the next page that shows one. */
export async function setNotice(notice: Notice): Promise<void> {
    await writeCookie(noticeCookie, JSON.stringify(notice), 60);
}

/**
 * The waiting notice, once: read from the cookie and the cookie cleared.
 * In the browser only.
 */
export function takeNotice(): Notice | null {
    const raw = readCookie(noticeCookie);

    if (raw === null) {
        return null;
    }

    void writeCookie(noticeCookie, '', 0);

    try {
        const value: unknown = JSON.parse(decodeURIComponent(raw));

        if (
            typeof value === 'object' &&
            value !== null &&
            'message' in value &&
            typeof value.message === 'string'
        ) {
            return {
                message: value.message,
                status:
                    'status' in value && typeof value.status === 'string'
                        ? value.status
                        : undefined,
                error: 'error' in value && value.error === true,
            };
        }
    } catch {
        // Not one of ours.
    }

    return null;
}

/** The notice waiting for this page, once it's mounted in the browser. */
export function useNotice(): Readonly<Ref<Notice | null>> {
    const notice = shallowRef<Notice | null>(null);

    onMounted(() => {
        notice.value = takeNotice();
    });

    return readonly(notice);
}

/** The holds that keep a user on Settings → Security until they're done. */
export type Hold = 'enroll-first' | 'change-password';

/**
 * The page a hold kept a user from: whose it is, and which hold, so only
 * that user carries on there, and only once that hold is lifted.
 */
export type Intended = { path: string; user: number; hold: Hold };

/** How long the intended page is kept: an hour, as a hold rarely lasts. */
const INTENDED_MAX_AGE = 60 * 60;

/** Keep the page a hold kept the user from. */
export async function setIntended(intended: Intended): Promise<void> {
    await writeCookie(
        intendedCookie,
        JSON.stringify(intended),
        INTENDED_MAX_AGE,
    );
}

/**
 * Forget the page a hold kept the user from: the session it was kept for
 * has ended (signed out, here or elsewhere), or the hold is over.
 */
export async function forgetIntended(): Promise<void> {
    await writeCookie(intendedCookie, '', 0, { onlyIfSet: true });
}

function readIntended(): Intended | null {
    const raw = readCookie(intendedCookie);

    if (raw === null) {
        return null;
    }

    try {
        const value: unknown = JSON.parse(decodeURIComponent(raw));

        if (
            typeof value === 'object' &&
            value !== null &&
            'path' in value &&
            typeof value.path === 'string' &&
            'user' in value &&
            typeof value.user === 'number' &&
            'hold' in value &&
            (value.hold === 'enroll-first' || value.hold === 'change-password')
        ) {
            return { path: value.path, user: value.user, hold: value.hold };
        }
    } catch {
        // Not one of ours.
    }

    return null;
}

function dropIntended(): void {
    void writeCookie(intendedCookie, '', 0);
}

/**
 * Who's signed in in this tab, from /api/me, which the intended page is
 * checked against. Browser only: on the server one process serves
 * everyone, so it's never set there.
 */
let signedInUser: number | null = null;

export function setSignedInUser(user: number | null): void {
    if (import.meta.client) {
        signedInUser = user;
    }
}

export function getSignedInUser(): number | null {
    return import.meta.client ? signedInUser : null;
}

/**
 * The page `hold` kept the signed-in user from, once: read from the cookie
 * and the cookie cleared. Null when none was kept, or it was kept for
 * someone else (then it's cleared too) or for another hold (then it's left
 * for that one). In the browser only.
 */
export function takeIntended(hold: Hold): string | null {
    const intended = readIntended();

    if (intended === null) {
        dropIntended();

        return null;
    }

    if (intended.user !== signedInUser) {
        dropIntended();

        return null;
    }

    if (intended.hold !== hold) {
        return null;
    }

    dropIntended();

    return intended.path;
}

export type SignInAlert = {
    type: string;
    factor: string | null;
    at: string;
    ip: string | null;
};

const noAlerts: SignInAlert[] = [];
const alerts = shallowRef<SignInAlert[]>(noAlerts);

/** Keep a sign in's alerts until the next page shows them. Browser only. */
export function rememberAlerts(value: unknown): void {
    if (import.meta.client) {
        alerts.value = Array.isArray(value)
            ? (value as SignInAlert[])
            : noAlerts;
    }
}

/**
 * Forget them, and the page a hold kept the user from, when signing out:
 * they're the last user's.
 */
export function clearAlerts(): void {
    rememberAlerts(noAlerts);

    if (import.meta.client) {
        dropIntended();
    }
}

/**
 * The alerts waiting to be shown, taken once the page showing them has
 * mounted, so they show on one page only.
 */
export function useSignInAlerts(): Readonly<Ref<SignInAlert[]>> {
    const shown = ref<SignInAlert[]>(alerts.value);

    onMounted(() => {
        shown.value = alerts.value.length > 0 ? alerts.value : shown.value;
        alerts.value = noAlerts;
    });

    return readonly(shown) as Readonly<Ref<SignInAlert[]>>;
}
