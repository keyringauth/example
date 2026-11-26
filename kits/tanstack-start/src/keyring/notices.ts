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
 *   cookie for the browser's session, as Laravel keeps the intended URL in
 *   its session. Taken once a second factor gets the user in.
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

/** Keep the page a hold kept the user from, for the browser's session. */
export const setIntended = createIsomorphicFn()
    .server(async (path: string) => {
        const { setCookie, getRequest } =
            await import('@tanstack/react-start/server');
        const { proxyOptions } = await import('@/server/config');
        const secure =
            (proxyOptions().frontendOrigin ?? new URL(getRequest().url))
                .protocol === 'https:';

        setCookie(intendedCookie(secure), path, {
            path: '/',
            sameSite: 'lax',
            secure,
        });
    })
    .client(async (path: string) => {
        const secure = window.location.protocol === 'https:';

        document.cookie = `${intendedCookie(secure)}=${encodeURIComponent(path)}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
    });

/**
 * The page a hold kept the user from, once: read from the cookie and the
 * cookie cleared. In the browser only.
 */
export function takeIntended(): string | null {
    const secure = window.location.protocol === 'https:';
    const name = intendedCookie(secure);
    const match = document.cookie.match(
        new RegExp(`(?:^|;\\s*)${name}=([^;]*)`),
    );

    if (!match) {
        return null;
    }

    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;

    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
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

/** Keep a sign in's alerts until the next page shows them. */
export function rememberAlerts(value: unknown): void {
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
        takeIntended();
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
