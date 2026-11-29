import { computed, type ComputedRef, type Ref } from 'vue';
import { useState } from '#imports';
import { LaravelError } from '~/keyring/navigate';
import { forgetIntended } from '~/keyring/notices';
import { laravelGet } from './laravel';
import type { SharedProps } from './types';

export type Me = {
    shared: SharedProps;
    /**
     * Keyring's message when this request found the session ended (revoked,
     * timed out, signed out elsewhere), or null.
     */
    signedOut: string | null;
};

/**
 * GET /api/me, for the layouts and the guards. When Keyring has ended the
 * session, the next call answers a 401 `signed-out` once, and the ones after
 * it 200 as a guest: that 401 is kept as `signedOut`, for a page that needs
 * a session to show on the login page, and the guest's props are loaded.
 * The page a hold kept for that session is forgotten. Any other failure
 * throws a LaravelError, with Laravel's status.
 */
export async function loadMe(): Promise<Me> {
    const answer = await laravelGet('/api/me');

    if (answer.ok) {
        return { shared: answer.data as SharedProps, signedOut: null };
    }

    if (answer.status === 401) {
        const guest = await laravelGet('/api/me');

        if (guest.ok) {
            if (answer.data.status === 'signed-out') {
                await forgetIntended();
            }

            return {
                shared: guest.data as SharedProps,
                signedOut:
                    answer.data.status === 'signed-out' &&
                    typeof answer.data.message === 'string'
                        ? answer.data.message
                        : null,
            };
        }
    }

    throw new LaravelError(
        String(answer.data.message ?? `Laravel answered ${answer.status}.`),
        answer.status,
    );
}

/**
 * /api/me, as the global middleware loaded it for this page. Nuxt's state:
 * one per request on the server, so one visitor's never reaches another's,
 * and handed to the browser with the page.
 */
export function useMe(): Ref<Me | null> {
    return useState<Me | null>('keyring:me', () => null);
}

/** What an Inertia page reads with usePage().props. */
export function useShared(): ComputedRef<SharedProps> {
    const me = useMe();

    return computed(() => {
        if (!me.value) {
            throw new Error('/api/me has not loaded yet.');
        }

        return me.value.shared;
    });
}
