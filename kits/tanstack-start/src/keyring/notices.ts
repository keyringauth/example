import { createIsomorphicFn } from '@tanstack/react-start';
import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * What the Inertia app reads from the session after a redirect, a headless
 * frontend carries to the next page itself:
 *
 * - a notice: Keyring's message for whatever sent the user on, such as
 *   "check your email" after registering, "you've been signed out", or the
 *   reason a sign in ran out. Kept in a short-lived cookie, so it survives
 *   a redirect from the server as well as one in the browser, and shown
 *   once by the page that reads it.
 * - the "was this you?" alerts of a sign in, from the answer that
 *   completed it (`to.answer.alerts`). Only ever in the browser, since sign
 *   ins are, so kept in memory until a page shows them.
 */

const COOKIE = 'keyring_notice';

export type Notice = {
    message: string;
    /** A reason something failed, such as a sign in that ran out. */
    error?: boolean;
};

/** Keep a notice for the next page that shows one. */
export const setNotice = createIsomorphicFn()
    .server(async (notice: Notice) => {
        const { setCookie } = await import('@tanstack/react-start/server');

        setCookie(COOKIE, JSON.stringify(notice), {
            path: '/',
            maxAge: 60,
            sameSite: 'lax',
        });
    })
    .client(async (notice: Notice) => {
        document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify(notice))}; Path=/; Max-Age=60; SameSite=Lax`;
    });

/** The notice waiting for this page, once. In the browser only. */
export function useNotice(): Notice | null {
    const [notice, setState] = useState<Notice | null>(null);

    useEffect(() => {
        const match = document.cookie.match(
            new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]*)`),
        );

        if (!match) {
            return;
        }

        document.cookie = `${COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;

        try {
            const value: unknown = JSON.parse(decodeURIComponent(match[1]));

            if (
                typeof value === 'object' &&
                value !== null &&
                'message' in value &&
                typeof value.message === 'string'
            ) {
                setState({
                    message: value.message,
                    error: 'error' in value && value.error === true,
                });
            }
        } catch {
            // Not one of ours: leave it unread.
        }
    }, []);

    return notice;
}

export type SignInAlert = {
    type: string;
    factor: string | null;
    at: string;
    ip: string | null;
};

let alerts: SignInAlert[] = [];
const listeners = new Set<() => void>();

/** Keep a sign in's alerts until the next page shows them. */
export function rememberAlerts(value: unknown): void {
    alerts = Array.isArray(value) ? (value as SignInAlert[]) : [];
    listeners.forEach((listener) => listener());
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
        if (alerts.length > 0) {
            alerts = noAlerts;
        }
    }, []);

    return shown.length > 0 ? shown : current;
}

const noAlerts: SignInAlert[] = [];
