import { describe, expect, test } from 'vite-plus/test';
import {
    documentCacheControl,
    documentHeaders,
    withDocumentHeaders,
} from './security-headers';

describe('security headers', () => {
    test("every page gets Keyring's", () => {
        const headers: Record<string, string> = withDocumentHeaders({
            'content-type': 'text/html;charset=utf-8',
        });

        for (const [name, value] of Object.entries(documentHeaders)) {
            expect(headers[name]).toBe(value);
        }

        expect(headers['cache-control']).toBe(documentCacheControl);
    });

    // A redirect from a page's middleware has no type yet when they're
    // added: h3 sends it as HTML afterwards.
    test('so does a page with no type yet, such as a redirect', () => {
        const headers: Record<string, string> = withDocumentHeaders({
            location: '/login',
        });

        expect(headers['x-frame-options']).toBe('DENY');
        expect(headers['cache-control']).toBe(documentCacheControl);
    });

    test("a page's own keep, whether its route rules or the page set them", () => {
        const page: Record<string, string> = {
            'Content-Type': 'text/html',
            'Referrer-Policy': 'no-referrer',
            'Cache-Control': 'no-store',
        };
        const headers = withDocumentHeaders(
            page,
            (name) => name === 'x-frame-options',
        );

        expect(headers['Referrer-Policy']).toBe('no-referrer');
        expect(headers['referrer-policy']).toBeUndefined();
        expect(headers['cache-control']).toBeUndefined();
        expect(headers['x-frame-options']).toBeUndefined();
        expect(headers['x-content-type-options']).toBe('nosniff');
    });

    test('anything but a page is left alone', () => {
        const json = { 'content-type': 'application/json' };

        expect(withDocumentHeaders(json)).toBe(json);
    });
});
