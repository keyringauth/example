import { json, KeyringRequestError } from '@keyringjs/keyring/react-headless';
import { createIsomorphicFn } from '@tanstack/react-start';

/** What Laravel answered a read with, whatever its status. */
export interface LaravelAnswer<T = Record<string, any>> {
    ok: boolean;
    status: number;
    data: T;
}

/**
 * GET a path on Laravel, such as "/api/me" or "/dashboard", from a route's
 * loader. While rendering on the server it goes straight to Laravel with the
 * browser's cookies (server/laravel.ts). In the browser it goes through
 * /backend with json(), like Keyring's own requests.
 */
export const laravelGet = createIsomorphicFn()
    .server(async (path: string): Promise<LaravelAnswer> => {
        const { serverGet } = await import('@/server/laravel');

        return serverGet(path);
    })
    .client(async (path: string): Promise<LaravelAnswer> => {
        try {
            return { ok: true, status: 200, data: await json('GET', path) };
        } catch (error) {
            if (error instanceof KeyringRequestError) {
                return { ok: false, status: error.status, data: error.data };
            }

            throw error;
        }
    });

/** A Laravel page's props, as `{ page, props }` answers them. */
export function pageProps<P>(answer: LaravelAnswer): P {
    return (answer.data.props ?? {}) as P;
}
