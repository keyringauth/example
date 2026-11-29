import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { RouteLocationNormalized } from 'vue-router';
import { renderAsServer, resetState } from '../../test/nuxt';
import { useMe, type Me } from '~/lib/me';

const { setNotice, forgetIntended } = vi.hoisted(() => ({
    setNotice: vi.fn(async () => {}),
    forgetIntended: vi.fn(async () => {}),
}));

vi.mock('~/keyring/notices', () => ({ setNotice, forgetIntended }));

const { default: auth } = await import('~/middleware/auth');
const { default: guest } = await import('~/middleware/guest');

function me(signedIn: boolean, signedOut: string | null = null): Me {
    return {
        shared: {
            name: 'App',
            auth: {
                user: signedIn
                    ? {
                          id: 1,
                          name: 'Taylor',
                          email: 'taylor@example.com',
                          email_verified_at: null,
                          created_at: '',
                          updated_at: '',
                      }
                    : null,
            },
            replaceRecoveryCodes: false,
            sidebarOpen: true,
        },
        signedOut,
    };
}

type Middleware = (
    to: RouteLocationNormalized,
    from: RouteLocationNormalized,
) => unknown;

/** Where a guard sent the user, or undefined when it let them through. */
async function guard(
    middleware: Middleware,
    who: Me,
    fullPath: string,
): Promise<string | undefined> {
    useMe().value = who;

    const to = { fullPath } as RouteLocationNormalized;
    const sent = (await middleware(to, to)) as
        | { navigateTo: string; external: boolean }
        | undefined;

    return sent?.navigateTo;
}

beforeEach(() => {
    resetState();
    renderAsServer(false);
    setNotice.mockClear();
    forgetIntended.mockClear();
});

describe('pages that need a session', () => {
    test('let a signed-in user through', async () => {
        expect(await guard(auth, me(true), '/dashboard')).toBeUndefined();
        expect(forgetIntended).not.toHaveBeenCalled();
    });

    test('send a guest to the login page, and back afterwards', async () => {
        expect(await guard(auth, me(false), '/settings/profile?x=1')).toBe(
            '/login?redirect=%2Fsettings%2Fprofile%3Fx%3D1',
        );
        expect(setNotice).not.toHaveBeenCalled();
        // The session a hold kept a page for is over.
        expect(forgetIntended).toHaveBeenCalled();
    });

    test("take Keyring's message when the session just ended", async () => {
        await guard(auth, me(false, "You've been signed out."), '/dashboard');

        expect(setNotice).toHaveBeenCalledWith({
            message: "You've been signed out.",
        });
    });

    test('on the server, send the browser there straight away', async () => {
        renderAsServer(true);
        useMe().value = me(false);

        const to = { fullPath: '/dashboard' } as RouteLocationNormalized;

        expect(await (auth as Middleware)(to, to)).toEqual({
            navigateTo: '/login?redirect=%2Fdashboard',
            external: true,
        });
    });
});

describe('pages for guests', () => {
    test('let a guest through', async () => {
        expect(await guard(guest, me(false), '/login')).toBeUndefined();
    });

    test('send a signed-in user on, to ?redirect= or the dashboard', async () => {
        expect(await guard(guest, me(true), '/login')).toBe('/dashboard');
        expect(
            await guard(
                guest,
                me(true),
                '/login?redirect=%2Fsettings%2Fprofile',
            ),
        ).toBe('/settings/profile');
        expect(
            await guard(guest, me(true), '/login?redirect=%2F%2Fevil.example'),
        ).toBe('/dashboard');
    });

    test('never to a ?redirect= that resolves to another site', async () => {
        for (const redirect of [
            '/.//evil.example',
            '/x/..//evil.example',
            '/.\\/evil.example',
        ]) {
            expect(
                await guard(
                    guest,
                    me(true),
                    `/login?${new URLSearchParams({ redirect })}`,
                ),
            ).toBe('/dashboard');
        }
    });
});
