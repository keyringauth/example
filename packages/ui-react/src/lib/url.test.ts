// @vitest-environment happy-dom
import { describe, expect, test } from 'vite-plus/test';
import { sameOriginUrl } from '@keyringjs/ui-react/lib/url';

describe('a URL on this site', () => {
    test('is kept, as the browser reads it', () => {
        expect(sameOriginUrl('/dashboard?x=1')).toBe(
            `${window.location.origin}/dashboard?x=1`,
        );
        expect(sameOriginUrl(`${window.location.origin}/settings`)).toBe(
            `${window.location.origin}/settings`,
        );
    });

    test('and nothing else', () => {
        for (const value of [
            'https://evil.example/dashboard',
            '//evil.example',
            '/\\evil.example',
            '/\t/evil.example',
            'javascript:alert(1)',
            'data:text/html,hi',
            '',
            null,
            undefined,
        ]) {
            expect(sameOriginUrl(value), String(value)).toBeUndefined();
        }
    });
});
