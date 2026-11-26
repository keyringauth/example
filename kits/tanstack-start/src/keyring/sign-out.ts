import { errorMessage, request } from '@keyringjs/keyring/react-headless';
import { useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { toast as showToast } from 'sonner';
import { clearAlerts } from './notices';

/**
 * Sign out with Keyring's POST /logout. Once it's worked, forget what the
 * browser kept for this user and go to the front page, with the router
 * invalidated so every page loads /api/me again as a guest. When it
 * didn't (a 419, a 500, no answer at all), stay, with the reason in
 * `error`, or with `toast`, in a toast: the sidebar's menu is gone by then.
 */
export function useSignOut() {
    const router = useRouter();
    const [error, setError] = useState<string | null>(null);

    async function signOut({ toast = false } = {}): Promise<void> {
        const fail = (message: string) =>
            toast ? showToast.error(message) : setError(message);

        setError(null);

        try {
            const answer = await request('POST', '/logout');

            if (!answer.ok) {
                fail(answer.message ?? 'Couldn’t sign out. Try again.');

                return;
            }
        } catch (failure) {
            fail(errorMessage(failure));

            return;
        }

        clearAlerts();
        await router.navigate({ to: '/' });
        await router.invalidate();
    }

    return { signOut, error };
}
