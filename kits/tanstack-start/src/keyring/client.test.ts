// @vitest-environment happy-dom
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import { intendedCookie, setSignedInUser, type Hold } from './notices';

const added = {
    authenticator: { factor: 'passkey', id: '1', name: 'Passkey' },
    recoveryCodes: ['a'],
};

vi.mock('@keyringjs/keyring/react-headless', async (original) => ({
    ...(await original<object>()),
    enroll: vi.fn(async () => added),
    confirmEnrollment: vi.fn(async () => added),
}));

const { confirmEnrollment, enroll } = await import('./client');

function intend(
    path: string,
    { user = 7, hold = 'enroll-first' }: { user?: number; hold?: Hold } = {},
): void {
    document.cookie = `${intendedCookie(false)}=${encodeURIComponent(JSON.stringify({ path, user, hold }))}; Path=/`;
}

beforeEach(() => setSignedInUser(7));

afterEach(() => {
    document.cookie = `${intendedCookie(false)}=; Path=/; Max-Age=0`;
    setSignedInUser(null);
});

describe("Keyring's helpers, as the shared components use them", () => {
    test('a second factor carries on to the page a hold kept the user from, once', async () => {
        intend('/settings/profile');

        expect(await enroll('passkey')).toEqual({
            ...added,
            continue: '/settings/profile',
        });
        expect(await enroll('passkey')).toEqual(added);
    });

    test('so does confirming an authenticator app', async () => {
        intend('/dashboard');

        expect(
            (await confirmEnrollment('totp', {}, { code: '123456' })).continue,
        ).toBe('/dashboard');
    });

    test("an emailed code isn't a second factor, so it doesn't", async () => {
        intend('/dashboard');

        expect(await confirmEnrollment('email-code', {})).toEqual(added);
        expect(document.cookie).toContain(intendedCookie(false));
    });

    test("another user's page is never theirs, and is forgotten", async () => {
        intend('/settings/profile', { user: 8 });

        expect(await enroll('passkey')).toEqual(added);
        expect(document.cookie).not.toMatch(/keyring_intended=[^;]/);
    });

    test('a page a password hold kept waits for that hold, not a second factor', async () => {
        intend('/settings/profile', { hold: 'change-password' });

        expect(await enroll('passkey')).toEqual(added);
        expect(document.cookie).toContain(intendedCookie(false));
    });

    test('only a path on this site is followed', async () => {
        intend('//evil.example');

        expect(await enroll('passkey')).toEqual(added);
    });
});
