import { createIsomorphicFn } from '@tanstack/react-start';
import { useEffect, useState, useSyncExternalStore } from 'react';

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

/** Keep a notice for the next page that shows one. */
export const setNotice = createIsomorphicFn()
    .server(async (notice: Notice) => {
        const { setCookie, getRequest } =
            await import('@tanstack/react-start/server');
        const { proxyOptions } = await import('@/server/config');
        const secure =
            (proxyOptions().frontendOrigin ?? new URL(getRequest().url))
                .protocol === 'https:';

        setCookie(noticeCookie(secure), JSON.stringify(notice), {
            path: '/',
            maxAge: 60,
            sameSite: 'lax',
            secure,
        });
    })
    .client(async (notice: Notice) => {
        const secure = window.location.protocol === 'https:';

        document.cookie = `${noticeCookie(secure)}=${encodeURIComponent(JSON.stringify(notice))}; Path=/; Max-Age=60; SameSite=Lax${secure ? '; Secure' : ''}`;
    });

/**
 * The waiting notice, once: read from the cookie and the cookie cleared.
 * In the browser only.
 */
export function takeNotice(): Notice | null {
    const secure = window.location.protocol === 'https:';
    const name = noticeCookie(secure);
    const match = document.cookie.match(
        new RegExp(`(?:^|;\\s*)${name}=([^;]*)`),
    );

    if (!match) {
        return null;
    }

    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;

    try {
        const value: unknown = JSON.parse(decodeURIComponent(match[1]));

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

/** The notice waiting for this page, once. */
export function useNotice(): Notice | null {
    const [notice, setState] = useState<Notice | null>(null);

    useEffect(() => {
        // Only ever set: under StrictMode the effect runs twice, and the
        // second finds the cookie already taken.
        const taken = takeNotice();

        if (taken) {
            setState(taken);
        }
    }, []);

    return notice;
}

/** The intended page's cookie, named like the notice's. */
export function intendedCookie(secure: boolean): string {
    return secure ? '__Host-keyring_intended' : 'keyring_intended';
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
export const setIntended = createIsomorphicFn()
    .server(async (intended: Intended) => {
        const { setCookie, getRequest } =
            await import('@tanstack/react-start/server');
        const { proxyOptions } = await import('@/server/config');
        const secure =
            (proxyOptions().frontendOrigin ?? new URL(getRequest().url))
                .protocol === 'https:';

        setCookie(intendedCookie(secure), JSON.stringify(intended), {
            path: '/',
            maxAge: INTENDED_MAX_AGE,
            sameSite: 'lax',
            secure,
        });
    })
    .client(async (intended: Intended) => {
        const secure = window.location.protocol === 'https:';

        document.cookie = `${intendedCookie(secure)}=${encodeURIComponent(JSON.stringify(intended))}; Path=/; Max-Age=${INTENDED_MAX_AGE}; SameSite=Lax${secure ? '; Secure' : ''}`;
    });

/**
 * Forget the page a hold kept the user from: the session it was kept for
 * has ended (signed out, here or elsewhere), or the hold is over.
 */
export const forgetIntended = createIsomorphicFn()
    .server(async () => {
        const { getCookie, setCookie, getRequest } =
            await import('@tanstack/react-start/server');
        const { proxyOptions } = await import('@/server/config');
        const secure =
            (proxyOptions().frontendOrigin ?? new URL(getRequest().url))
                .protocol === 'https:';
        const name = intendedCookie(secure);

        if (getCookie(name) !== undefined) {
            setCookie(name, '', {
                path: '/',
                maxAge: 0,
                sameSite: 'lax',
                secure,
            });
        }
    })
    .client(async () => {
        dropIntended();
    });

function readIntended(): Intended | null {
    const name = intendedCookie(window.location.protocol === 'https:');
    const match = document.cookie.match(
        new RegExp(`(?:^|;\\s*)${name}=([^;]*)`),
    );

    if (!match) {
        return null;
    }

    try {
        const value: unknown = JSON.parse(decodeURIComponent(match[1]));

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
    const secure = window.location.protocol === 'https:';

    document.cookie = `${intendedCookie(secure)}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/**
 * Who's signed in in this tab, from the root route's /api/me, which the
 * intended page is checked against. Browser only: on the server one
 * process serves everyone.
 */
let signedInUser: number | null = null;

export function setSignedInUser(user: number | null): void {
    signedInUser = user;
}

export function getSignedInUser(): number | null {
    return signedInUser;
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
let alerts: SignInAlert[] = noAlerts;
const listeners = new Set<() => void>();

/**
 * Keep a sign in's alerts until the next page shows them. Browser only: on
 * the server, this module's state would be every visitor's.
 */
export function rememberAlerts(value: unknown): void {
    if (typeof window === 'undefined') {
        return;
    }

    alerts = Array.isArray(value) ? (value as SignInAlert[]) : noAlerts;
    listeners.forEach((listener) => listener());
}

/**
 * Forget them, and the page a hold kept the user from, when signing out:
 * they're the last user's.
 */
export function clearAlerts(): void {
    rememberAlerts(noAlerts);

    if (typeof document !== 'undefined') {
        dropIntended();
    }
}

/**
 * The alerts waiting to be shown, taken once the page showing them has
 * rendered them, so they show on one page only.
 */
export function useSignInAlerts(): SignInAlert[] {
    const current = useSyncExternalStore(
        (listener) => {
            listeners.add(listener);

            return () => listeners.delete(listener);
        },
        () => alerts,
        () => noAlerts,
    );
    const [shown] = useState(current);

    useEffect(() => {
        alerts = noAlerts;
    }, []);

    return shown.length > 0 ? shown : current;
}
