import {
    afterAll,
    beforeAll,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import { sameOriginUrl } from '@/lib/url';
import * as shared from '@keyringjs/ui-react/lib/url'; // @monorepo-only

/**
 * sameOriginUrl() keeps a full page load to a URL an answer gave on this
 * site. Every copy of it runs the same cases, so they never drift apart.
 */
const copies: [string, typeof sameOriginUrl][] = [
    ['resources/js', sameOriginUrl],
];
copies.push(['packages/ui-react', shared.sameOriginUrl]); // @monorepo-only

const origin = 'https://app.example.test';

beforeAll(() => {
    // The tests run in Node: a page on this site, as far as they look.
    vi.stubGlobal('window', { location: new URL(`${origin}/settings`) });
});

afterAll(() => {
    vi.unstubAllGlobals();
});

describe.each(copies)('sameOriginUrl() in %s', (_, sameOriginUrl) => {
    test('keeps a URL on this site, as the browser reads it', () => {
        expect(sameOriginUrl('/dashboard?x=1')).toBe(`${origin}/dashboard?x=1`);
        expect(sameOriginUrl('billing')).toBe(`${origin}/billing`);
        expect(sameOriginUrl(`${origin}/settings#a`)).toBe(
            `${origin}/settings#a`,
        );
    });

    test('and nothing else', () => {
        for (const value of [
            'https://evil.example/dashboard',
            'http://app.example.test/dashboard',
            'https://app.example.test:8443/',
            '//evil.example',
            '/\\evil.example',
            '/\t/evil.example',
            'javascript:alert(1)',
            'data:text/html,hi',
            'http://[',
            '',
            null,
            undefined,
        ]) {
            expect(sameOriginUrl(value), String(value)).toBeUndefined();
        }
    });
});

describe('without a window, as on the server', () => {
    test.each(copies)('%s gives nothing', (_, sameOriginUrl) => {
        vi.stubGlobal('window', undefined);

        expect(sameOriginUrl('/dashboard')).toBeUndefined();

        vi.stubGlobal('window', { location: new URL(`${origin}/settings`) });
    });
});
