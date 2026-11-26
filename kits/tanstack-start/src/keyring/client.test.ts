// @vitest-environment happy-dom
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import { intendedCookie } from './notices';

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

function intend(path: string): void {
    document.cookie = `${intendedCookie(false)}=${encodeURIComponent(path)}; Path=/`;
}

afterEach(() => {
    document.cookie = `${intendedCookie(false)}=; Path=/; Max-Age=0`;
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

    test('only a path on this site is followed', async () => {
        intend('//evil.example');

        expect(await enroll('passkey')).toEqual(added);
    });
});
