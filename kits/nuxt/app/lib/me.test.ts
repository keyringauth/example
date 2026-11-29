import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import { renderAsServer, resetState } from '../../test/nuxt';
import type { LaravelAnswer } from './laravel';

const answers: LaravelAnswer[] = [];

const forgetIntended = vi.fn(async () => {});

vi.mock('./laravel', () => ({
    laravelGet: vi.fn(async () => answers.shift()),
}));
vi.mock('~/keyring/notices', () => ({ forgetIntended }));

const { loadMe, useMe } = await import('./me');
const { default: meMiddleware } = await import('~/middleware/01.me.global');

type Middleware = (to: { matched: unknown[] }) => Promise<unknown>;

/** A visit to a page, or to a path no page matches. */
const page = { matched: [{ path: '/dashboard' }] };
const unmatched = { matched: [] };

const guest = {
    name: 'App',
    auth: { user: null },
    replaceRecoveryCodes: false,
    sidebarOpen: true,
};

beforeEach(() => {
    resetState();
    renderAsServer(false);
    answers.length = 0;
    forgetIntended.mockClear();
});

describe('loadMe()', () => {
    test('signed in, or a guest', async () => {
        answers.push({ ok: true, status: 200, data: guest });

        expect(await loadMe()).toEqual({ shared: guest, signedOut: null });
    });

    test("Keyring's one-off 401 is kept, and the guest's props loaded", async () => {
        answers.push(
            {
                ok: false,
                status: 401,
                data: {
                    status: 'signed-out',
                    message: "You've been signed out.",
                    page: 'login',
                },
            },
            { ok: true, status: 200, data: guest },
        );

        expect(await loadMe()).toEqual({
            shared: guest,
            signedOut: "You've been signed out.",
        });
        // And the page a hold kept for that session is forgotten.
        expect(forgetIntended).toHaveBeenCalled();
    });

    test("a plain 401 isn't a session that ended", async () => {
        answers.push(
            { ok: false, status: 401, data: { message: 'Unauthenticated.' } },
            { ok: true, status: 200, data: guest },
        );

        expect((await loadMe()).signedOut).toBeNull();
        expect(forgetIntended).not.toHaveBeenCalled();
    });

    test('anything else throws', async () => {
        answers.push({
            ok: false,
            status: 500,
            data: { message: 'Server Error' },
        });

        await expect(loadMe()).rejects.toThrow('Server Error');
    });
});

describe("every page's /api/me", () => {
    test('is loaded for the page', async () => {
        answers.push({ ok: true, status: 200, data: guest });

        await (meMiddleware as unknown as Middleware)(page);

        expect(useMe().value).toEqual({ shared: guest, signedOut: null });
    });

    test('is never asked for on a path no page matches', async () => {
        await (meMiddleware as unknown as Middleware)(unmatched);

        expect(answers).toEqual([]);
        expect(useMe().value).toBeNull();
    });

    // Nuxt only shows its error page in the browser for a fatal error: any
    // other just cancels the navigation, and nothing seems to happen.
    test("is Nuxt's error page when it fails, in the browser too", async () => {
        answers.push({
            ok: false,
            status: 503,
            data: { message: 'Service Unavailable' },
        });

        await expect(
            (meMiddleware as unknown as Middleware)(page),
        ).rejects.toMatchObject({
            statusCode: 503,
            statusMessage: 'Service Unavailable',
            fatal: true,
        });
    });
});
