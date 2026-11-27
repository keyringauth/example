import { describe, expect, test } from 'vite-plus/test';
import { documentHeaders, withDocumentHeaders } from './security-headers';

describe('security headers', () => {
    test("every page gets Keyring's", () => {
        const headers: Record<string, string> = withDocumentHeaders({
            'content-type': 'text/html;charset=utf-8',
        });

        for (const [name, value] of Object.entries(documentHeaders)) {
            expect(headers[name]).toBe(value);
        }
    });

    test("a page's own keep, whether its route rules or the page set them", () => {
        const page: Record<string, string> = {
            'Content-Type': 'text/html',
            'Referrer-Policy': 'no-referrer',
        };
        const headers = withDocumentHeaders(
            page,
            (name) => name === 'x-frame-options',
        );

        expect(headers['Referrer-Policy']).toBe('no-referrer');
        expect(headers['referrer-policy']).toBeUndefined();
        expect(headers['x-frame-options']).toBeUndefined();
        expect(headers['x-content-type-options']).toBe('nosniff');
    });

    test('anything but a page is left alone', () => {
        const json = { 'content-type': 'application/json' };

        expect(withDocumentHeaders(json)).toBe(json);
        expect(withDocumentHeaders({})).toEqual({});
    });
});
