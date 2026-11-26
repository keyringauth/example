import { describe, expect, test } from 'vite-plus/test';
import { documentHeaders, withDocumentHeaders } from './security-headers';

describe('security headers', () => {
    test("every page gets Keyring's", () => {
        const page = new Response('<!doctype html>', {
            headers: { 'content-type': 'text/html; charset=utf-8' },
        });

        const headers = withDocumentHeaders(page).headers;

        for (const [name, value] of Object.entries(documentHeaders)) {
            expect(headers.get(name)).toBe(value);
        }
    });

    test("a page's own keep, and so do its cookies and status", () => {
        const headers = new Headers({
            'content-type': 'text/html',
            'referrer-policy': 'no-referrer',
        });
        headers.append('set-cookie', 'a=1; path=/');
        headers.append('set-cookie', 'b=2; path=/');

        const response = withDocumentHeaders(
            new Response('<!doctype html>', { status: 404, headers }),
        );

        expect(response.status).toBe(404);
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.getSetCookie()).toEqual([
            'a=1; path=/',
            'b=2; path=/',
        ]);
    });

    test('anything but a page is left alone', () => {
        const json = new Response('{}', {
            headers: { 'content-type': 'application/json' },
        });

        expect(withDocumentHeaders(json)).toBe(json);
    });
});
