import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { LaravelAnswer } from './laravel';

const answers: LaravelAnswer[] = [];

vi.mock('./laravel', () => ({
    laravelGet: vi.fn(async () => answers.shift()),
}));

const { loadMe } = await import('./me');

const guest = {
    name: 'App',
    auth: { user: null },
    replaceRecoveryCodes: false,
    sidebarOpen: true,
};

beforeEach(() => {
    answers.length = 0;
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
    });

    test("a plain 401 isn't a session that ended", async () => {
        answers.push(
            { ok: false, status: 401, data: { message: 'Unauthenticated.' } },
            { ok: true, status: 200, data: guest },
        );

        expect((await loadMe()).signedOut).toBeNull();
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
