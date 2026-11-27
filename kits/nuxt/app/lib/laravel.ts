import { json, KeyringRequestError } from '@keyringjs/keyring/vue-headless';
import { useRequestEvent } from '#imports';
import type { LaravelAnswer } from '../../server/lib/laravel';

export type { LaravelAnswer };

/**
 * GET a path on Laravel, such as "/api/me" or "/dashboard", from a route's
 * middleware. While rendering on the server it goes straight to Laravel
 * with the browser's cookies (server/lib/laravel.ts), for the request this
 * page is rendered for. In the browser it goes through /backend with
 * json(), like Keyring's own requests.
 */
export async function laravelGet(path: string): Promise<LaravelAnswer> {
    if (import.meta.server) {
        const event = useRequestEvent();

        if (!event) {
            throw new Error(`No request to read ${path} from Laravel for.`);
        }

        const { serverGet } = await import('../../server/lib/laravel');

        return serverGet(event, path);
    }

    try {
        return { ok: true, status: 200, data: await json('GET', path) };
    } catch (error) {
        if (error instanceof KeyringRequestError) {
            return { ok: false, status: error.status, data: error.data };
        }

        throw error;
    }
}

/** A Laravel page's props, as `{ page, props }` answers them. */
export function pageProps<P>(answer: LaravelAnswer): P {
    return (answer.data.props ?? {}) as P;
}
