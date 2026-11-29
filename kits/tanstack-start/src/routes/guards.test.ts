import { isRedirect } from '@tanstack/react-router';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { Me } from '@/lib/me';

const setNotice = vi.fn(async () => {});
const forgetIntended = vi.fn(async () => {});

vi.mock('@/keyring/notices', () => ({ setNotice, forgetIntended }));

const { Route: App } = await import('./_app');
const { Route: Guest } = await import('./_guest');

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

/** Where a guard sent the user, or undefined when it let them through. */
async function guard(
    route: { options: { beforeLoad?: unknown } },
    context: { me: Me },
    href: string,
): Promise<string | undefined> {
    const [, search = ''] = href.split('?');
    const beforeLoad = route.options.beforeLoad as (ctx: unknown) => unknown;

    try {
        await beforeLoad({
            context,
            location: { href, searchStr: search ? `?${search}` : '' },
        });
    } catch (error) {
        if (isRedirect(error)) {
            return error.options.href;
        }

        throw error;
    }

    return undefined;
}

beforeEach(() => {
    setNotice.mockClear();
    forgetIntended.mockClear();
});

describe('pages that need a session', () => {
    test('let a signed-in user through', async () => {
        expect(
            await guard(App, { me: me(true) }, '/dashboard'),
        ).toBeUndefined();
        expect(forgetIntended).not.toHaveBeenCalled();
    });

    test('send a guest to the login page, and back afterwards', async () => {
        expect(
            await guard(App, { me: me(false) }, '/settings/profile?x=1'),
        ).toBe('/login?redirect=%2Fsettings%2Fprofile%3Fx%3D1');
        expect(setNotice).not.toHaveBeenCalled();
        // The session a hold kept a page for is over.
        expect(forgetIntended).toHaveBeenCalled();
    });

    test("take Keyring's message when the session just ended", async () => {
        await guard(
            App,
            { me: me(false, "You've been signed out.") },
            '/dashboard',
        );

        expect(setNotice).toHaveBeenCalledWith({
            message: "You've been signed out.",
        });
    });
});

describe('pages for guests', () => {
    test('let a guest through', async () => {
        expect(await guard(Guest, { me: me(false) }, '/login')).toBeUndefined();
    });

    test('send a signed-in user on, to ?redirect= or the dashboard', async () => {
        expect(await guard(Guest, { me: me(true) }, '/login')).toBe(
            '/dashboard',
        );
        expect(
            await guard(
                Guest,
                { me: me(true) },
                '/login?redirect=%2Fsettings%2Fprofile',
            ),
        ).toBe('/settings/profile');
        expect(
            await guard(
                Guest,
                { me: me(true) },
                '/login?redirect=%2F%2Fevil.example',
            ),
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
                    Guest,
                    { me: me(true) },
                    `/login?${new URLSearchParams({ redirect })}`,
                ),
            ).toBe('/dashboard');
        }
    });
});
