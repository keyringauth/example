import { describe, expect, test } from 'vite-plus/test';
import { CookieJar } from './cookies';

describe('the cookies Laravel sets while a page renders', () => {
    test("leave the browser's as they are until Laravel sets any", () => {
        const jar = new CookieJar();

        expect(jar.header('session=abc; XSRF-TOKEN=t')).toBe(
            'session=abc; XSRF-TOKEN=t',
        );
        expect(jar.header(null)).toBeNull();
    });

    test("take the place of the browser's, and keep the rest", () => {
        const jar = new CookieJar();

        jar.take([
            'session=new; expires=Fri, 27 Nov 2099 14:00:00 GMT; Max-Age=7200; path=/; httponly; samesite=lax',
            'remembered_session=eyJ%3D%3D; path=/; httponly',
        ]);

        expect(
            jar.header('session=abc; remembered_session=old; known_device=d'),
        ).toBe('known_device=d; session=new; remembered_session=eyJ%3D%3D');
    });

    test('drop what Laravel cleared', () => {
        const jar = new CookieJar();
        const now = Date.parse('2026-11-27T12:00:00Z');

        jar.take(
            [
                'remember_web_x=deleted; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0; path=/',
                'keyring_notice=; expires=Thu, 26 Nov 2026 12:00:00 GMT; path=/',
                // Max-Age counts over Expires.
                'kept=yes; expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=60',
            ],
            now,
        );

        expect(
            jar.header('remember_web_x=r; keyring_notice=n; session=s'),
        ).toBe('session=s; kept=yes');
    });

    test('give a visitor without cookies the ones the last read set', () => {
        const jar = new CookieJar();

        jar.take(['XSRF-TOKEN=u; path=/', 'session=new; path=/; httponly']);

        expect(jar.header(null)).toBe('XSRF-TOKEN=u; session=new');
    });

    test('keep the last of two reads', () => {
        const jar = new CookieJar();

        jar.take(['session=first; path=/']);
        jar.take(['session=second; path=/']);

        expect(jar.header('session=abc')).toBe('session=second');
    });
});
