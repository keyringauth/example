// @vitest-environment happy-dom
import type { AnyRouter } from '@tanstack/react-router';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';

const request = vi.fn();
const toastError = vi.fn();

vi.mock('@keyringjs/keyring/react-headless', async (original) => ({
    ...(await original<object>()),
    request,
}));
vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('@/keyring/notices', () => ({
    clearAlerts: vi.fn(),
    setIntended: vi.fn(async () => {}),
    setNotice: vi.fn(async () => {}),
    rememberAlerts: vi.fn(),
    takeNotice: vi.fn(),
}));

const { linkMethod, routerFor } = await import('./router-adapter');

function fakeRouter(href = '/settings/security') {
    return {
        state: { location: { href } },
        navigate: vi.fn(async () => {}),
        invalidate: vi.fn(async () => {}),
    };
}

beforeEach(() => {
    request.mockReset();
    toastError.mockReset();
});

describe("the shared components' router", () => {
    test('visits a page of this app with the router', () => {
        const router = fakeRouter();

        routerFor(router as unknown as AnyRouter).visit('/login');

        expect(router.navigate).toHaveBeenCalledWith({ href: '/login' });
    });

    test("visits this frontend's confirm page for Laravel's, and comes back", async () => {
        const router = fakeRouter('/settings/security');

        routerFor(router as unknown as AnyRouter).visit(
            `${window.location.origin}/backend/confirm`,
        );
        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalled());

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/confirm?redirect=%2Fsettings%2Fsecurity',
        });
    });

    test('a write that stays here reloads the page', async () => {
        const router = fakeRouter();

        request.mockResolvedValue({
            ok: true,
            data: { status: 'device-revoked', message: 'Signed out.' },
            errors: {},
            message: null,
            error: null,
            to: null,
        });

        routerFor(router as unknown as AnyRouter).delete('/user/devices/1');
        await vi.waitFor(() => expect(router.invalidate).toHaveBeenCalled());

        expect(request).toHaveBeenCalledWith('DELETE', '/user/devices/1');
        expect(router.navigate).not.toHaveBeenCalled();
    });

    test('a write that needs a fresh verification goes to confirm', async () => {
        const router = fakeRouter();

        request.mockResolvedValue({
            ok: false,
            data: {},
            errors: {},
            message: 'Confirm it’s you.',
            error: null,
            to: {
                page: 'confirm',
                redirect: null,
                status: null,
                httpStatus: 423,
                answer: {},
            },
        });

        routerFor(router as unknown as AnyRouter).delete('/user/devices/1');
        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalled());

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/confirm?redirect=%2Fsettings%2Fsecurity',
        });
        expect(router.invalidate).not.toHaveBeenCalled();
    });

    test('a write that fails and goes nowhere is a toast', async () => {
        const router = fakeRouter();

        request.mockResolvedValue({
            ok: false,
            data: {},
            errors: {},
            message: 'Too many requests.',
            error: null,
            to: null,
        });

        routerFor(router as unknown as AnyRouter).delete('/user/email');
        await vi.waitFor(() => expect(toastError).toHaveBeenCalled());

        expect(toastError).toHaveBeenCalledWith('Too many requests.');
        expect(router.invalidate).not.toHaveBeenCalled();
    });
});

describe("a link's method", () => {
    test("is its own, or its Wayfinder route's, or GET", () => {
        expect(linkMethod({ url: '/logout', method: 'post' })).toBe('post');
        expect(linkMethod('/user/email', 'delete')).toBe('delete');
        expect(linkMethod({ url: '/x', method: 'post' }, 'put')).toBe('put');
        expect(linkMethod('/dashboard')).toBe('get');
    });
});
