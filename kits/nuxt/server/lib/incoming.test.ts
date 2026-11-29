import { createEvent, type H3Event } from 'h3';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { describe, expect, test } from 'vite-plus/test';
import { incomingUrl, requestPath } from './incoming';

/** A request as h3 hands it over, with `url` as its request line's target. */
function request(url: string): H3Event {
    const req = new IncomingMessage(new Socket());
    req.url = url;
    req.method = 'GET';
    req.headers = { host: 'localhost:3765' };

    return createEvent(req, new ServerResponse(req));
}

describe("the request line's path", () => {
    test('is read as a path on this server', () => {
        expect(requestPath(request('/backend/user?x=1'))).toBe('/backend/user');
        expect(incomingUrl(request('/backend/user?x=1')).href).toBe(
            'http://localhost:3765/backend/user?x=1',
        );
    });

    test('never names another host, however its slashes start', () => {
        for (const target of [
            '//evil.example/backend/x',
            '/\\evil.example/backend/x',
            '/\\/evil.example/backend/x',
        ]) {
            const url = incomingUrl(request(target));

            expect(url.host).toBe('localhost:3765');
            expect(url.pathname).toBe('/evil.example/backend/x');
            expect(requestPath(request(target))).toBe(
                '/evil.example/backend/x',
            );
        }
    });

    test('an absolute target counts by its path only', () => {
        expect(
            incomingUrl(request('http://evil.example/backend/x?y=1')).href,
        ).toBe('http://localhost:3765/backend/x?y=1');
    });

    test('an absolute target never names another host by its path either', () => {
        for (const target of [
            'http://a//evil.example/backend/x',
            'http://a/\\evil.example/backend/x',
            'http://a///evil.example/backend/x',
        ]) {
            const url = incomingUrl(request(target));

            expect(url.host, target).toBe('localhost:3765');
            expect(url.pathname, target).toBe('/evil.example/backend/x');
            expect(requestPath(request(target)), target).toBe(
                '/evil.example/backend/x',
            );
        }
    });
});
