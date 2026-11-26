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
        ).toEqual({ href: '/settings/profile', external: false });
        expect(targetFor(to({ status: 'authenticated' }), '/login')).toEqual({
            href: '/dashboard',
            external: false,
        });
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
            ).toEqual({ href: '/dashboard', external: false });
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
        ).toEqual({
            href: '/confirm?redirect=%2Fsettings%2Fsecurity%3Ftab%3D1',
            external: false,
        });
    });

    test("a guest's 401 goes to the login page, and back here afterwards", () => {
        expect(
            targetFor(to({ page: 'login', httpStatus: 401 }), '/dashboard'),
        ).toEqual({ href: '/login?redirect=%2Fdashboard', external: false });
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
        ).toEqual({ href: '/login', external: false });
    });

    test('a challenge carries ?redirect= on, and nothing else of the query', () => {
        expect(
            targetFor(
                to({ page: 'challenge', status: 'challenge' }),
                '/login?redirect=%2Fsettings&signature=secret',
            ),
        ).toEqual({
            href: '/login/challenge?redirect=%2Fsettings',
            external: false,
        });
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
        ).toEqual({ href: '/settings/security', external: false });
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
});
