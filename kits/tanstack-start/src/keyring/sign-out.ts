import { request } from '@keyringjs/keyring/react-headless';
import { useRouter } from '@tanstack/react-router';

/**
 * Sign out with Keyring's POST /logout, then go to the front page. The
 * router is invalidated, so every page loads /api/me again as a guest.
 */
export function useSignOut() {
    const router = useRouter();

    return async () => {
        await request('POST', '/logout');
        await router.navigate({ to: '/' });
        await router.invalidate();
    };
}
