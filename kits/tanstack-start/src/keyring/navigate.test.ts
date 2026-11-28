import type { Destination } from '@keyringjs/keyring/react-headless';
import { describe, expect, test } from 'vite-plus/test';
import { localPath } from '@/lib/local-path';
import { targetFor } from './navigate';

function to(overrides: Partial<Destination>): Destination {
    return {
        page: null,
        redirect: null,
        status: null,
        httpStatus: null,
        answer: {},
        ...overrides,
    };
}

describe('where an answer goes', () => {
    test('a sign in goes back to ?redirect=, or the dashboard', () => {
        expect(
            targetFor(
                to({ status: 'authenticated' }),
                '/login?redirect=%2Fsettings%2Fprofile',
            ),
        ).toEqual('/settings/profile');
        expect(targetFor(to({ status: 'authenticated' }), '/login')).toEqual(
            '/dashboard',
        );
    });

    test('only a local path is followed from ?redirect=', () => {
        for (const evil of [
            'https://evil.example',
            '//evil.example',
            '/\\evil.example',
            'javascript:alert(1)',
        ]) {
            expect(
                targetFor(
                    to({ status: 'authenticated' }),
                    `/login?${new URLSearchParams({ redirect: evil })}`,
                ),
            ).toEqual('/dashboard');
        }
    });

    test('a 423 goes to confirm, and back here afterwards', () => {
        expect(
            targetFor(
                to({
                    page: 'confirm',
                    httpStatus: 423,
                    redirect: 'http://localhost:3765/backend/confirm',
                }),
                '/settings/security?tab=1',
            ),
        ).toEqual('/confirm?redirect=%2Fsettings%2Fsecurity%3Ftab%3D1');
    });

    test("a guest's 401 goes to the login page, and back here afterwards", () => {
        expect(
            targetFor(to({ page: 'login', httpStatus: 401 }), '/dashboard'),
        ).toEqual('/login?redirect=%2Fdashboard');
    });

    test("sign-in-to-verify doesn't carry the link's signature to the login page", () => {
        expect(
            targetFor(
                to({
                    page: 'login',
                    status: 'sign-in-to-verify',
                    httpStatus: 401,
                }),
                '/email/verify/1/abc?expires=1&signature=secret',
            ),
        ).toEqual('/login');
    });

    test('a challenge carries ?redirect= on, and nothing else of the query', () => {
        expect(
            targetFor(
                to({ page: 'challenge', status: 'challenge' }),
                '/login?redirect=%2Fsettings&signature=secret',
            ),
        ).toEqual('/login/challenge?redirect=%2Fsettings');
    });

    test("this frontend's URLs become paths, and Laravel's are never followed", () => {
        expect(
            targetFor(
                to({
                    httpStatus: 403,
                    redirect: 'http://localhost:3765/settings/security',
                }),
                '/dashboard',
            ),
        ).toEqual('/settings/security');
        expect(
            targetFor(
                to({ redirect: 'http://localhost:3765/backend/dashboard' }),
                '/',
            ),
        ).toBeNull();
    });

    test('an answer that names nowhere stays put', () => {
        expect(targetFor(to({}), '/login')).toBeNull();
    });

    test("a page that's only a name objects have stays put", () => {
        for (const page of [
            'constructor',
            '__proto__',
            'toString',
            'hasOwnProperty',
        ]) {
            expect(targetFor(to({ page }), '/login'), page).toBeNull();
        }
    });
});

describe('local paths', () => {
    test('a path on this site', () => {
        expect(localPath('/dashboard')).toBe('/dashboard');
        expect(localPath('/settings/profile?x=1#y')).toBe(
            '/settings/profile?x=1#y',
        );
    });

    test('anything else', () => {
        expect(localPath('//evil.example')).toBeUndefined();
        expect(localPath('/\\evil.example')).toBeUndefined();
        expect(localPath('/\t/evil.example')).toBeUndefined();
        expect(localPath('/\n/evil.example')).toBeUndefined();
        expect(localPath('https://evil.example')).toBeUndefined();
        expect(localPath('dashboard')).toBeUndefined();
        expect(localPath(42)).toBeUndefined();
        expect(localPath(undefined)).toBeUndefined();
    });

    test('a path that only resolves to another site', () => {
        expect(localPath('/.//evil.example')).toBeUndefined();
        expect(localPath('/x/..//evil.example')).toBeUndefined();
        expect(localPath('/.\\/evil.example')).toBeUndefined();
        expect(localPath('/./\\evil.example')).toBeUndefined();
        expect(localPath('/%2e//evil.example')).toBeUndefined();
        expect(localPath('/.//evil.example\t')).toBeUndefined();
    });

    test('the path as the browser reads it', () => {
        expect(localPath('/settings/../dashboard')).toBe('/dashboard');
        expect(localPath('/./settings/profile?x=1#y')).toBe(
            '/settings/profile?x=1#y',
        );
        expect(localPath('/a\\b')).toBe('/a/b');
    });
});
