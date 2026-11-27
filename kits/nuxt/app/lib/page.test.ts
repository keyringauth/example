import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { RouteLocationNormalized } from 'vue-router';
import { renderAsServer, resetState, useState } from '../../test/nuxt';
import type { LaravelAnswer } from './laravel';

const answers: LaravelAnswer[] = [];
const asked: string[] = [];

vi.mock('./laravel', () => ({
    laravelGet: vi.fn(async (path: string) => {
        asked.push(path);

        return answers.shift();
    }),
    pageProps: (answer: LaravelAnswer) => answer.data.props ?? {},
}));
vi.mock('~/keyring/notices', () => ({
    setNotice: vi.fn(async () => {}),
    setIntended: vi.fn(async () => {}),
    forgetIntended: vi.fn(async () => {}),
    rememberAlerts: vi.fn(),
    getSignedInUser: () => null,
}));

const { loadPage } = await import('./page');

type Middleware = (to: RouteLocationNormalized) => Promise<unknown>;

const to = (fullPath: string, name = 'page') =>
    ({ fullPath, name }) as unknown as RouteLocationNormalized;

beforeEach(() => {
    resetState();
    renderAsServer(false);
    answers.length = 0;
    asked.length = 0;
});

describe("a page's middleware", () => {
    test("loads the page's props from Laravel, for it alone", async () => {
        answers.push({
            ok: true,
            status: 200,
            data: { page: 'settings/profile', props: { pendingEmail: null } },
        });

        await (loadPage('/settings/profile') as Middleware)(
            to('/settings/profile', 'settings-profile'),
        );

        expect(asked).toEqual(['/settings/profile']);
        expect(useState('keyring:page:settings-profile').value).toEqual({
            props: { pendingEmail: null },
        });
    });

    test('goes where Laravel says instead, straight away from the server', async () => {
        renderAsServer(true);
        answers.push({
            ok: false,
            status: 423,
            data: {
                message: 'Confirm it’s you.',
                page: 'confirm',
                redirect: 'http://localhost/backend/confirm',
            },
        });

        expect(
            await (loadPage('/settings/security') as Middleware)(
                to('/settings/security'),
            ),
        ).toEqual({
            navigateTo: '/confirm?redirect=%2Fsettings%2Fsecurity',
            external: true,
        });
    });

    test("is Nuxt's error page for an answer no page goes on from", async () => {
        answers.push({
            ok: false,
            status: 500,
            data: { message: 'Server Error' },
        });

        await expect(
            (loadPage('/dashboard') as Middleware)(to('/dashboard')),
        ).rejects.toMatchObject({
            statusCode: 500,
            statusMessage: 'Server Error',
            fatal: true,
        });
    });

    // In the browser Nuxt only shows its error page for a fatal error: any
    // other just cancels the navigation, and the user sees nothing happen.
    test('is the error page in the browser too, as a fatal error', async () => {
        renderAsServer(false);
        answers.push({
            ok: false,
            status: 404,
            data: { message: 'Not Found' },
        });

        await expect(
            (loadPage('/dashboard') as Middleware)(to('/dashboard')),
        ).rejects.toMatchObject({
            statusCode: 404,
            statusMessage: 'Not Found',
            fatal: true,
        });
    });

    test('is a fatal 500 when nothing answered', async () => {
        renderAsServer(false);
        const { laravelGet } = await import('./laravel');
        vi.mocked(laravelGet).mockRejectedValueOnce(
            new TypeError('Failed to fetch'),
        );

        await expect(
            (loadPage('/dashboard') as Middleware)(to('/dashboard')),
        ).rejects.toMatchObject({
            statusCode: 500,
            message: 'Failed to fetch',
            fatal: true,
        });
    });

    test("is the emailed link's own page for a link that doesn't work", async () => {
        answers.push({
            ok: false,
            status: 403,
            data: { message: 'Invalid signature.' },
        });

        await (
            loadPage((route) => route.fullPath, { emailed: true }) as Middleware
        )(to('/devices/1/report?signature=x'));

        expect(asked).toEqual(['/devices/1/report?signature=x']);
        expect(useState('keyring:page:page').value).toEqual({
            error: { message: 'Invalid signature.', status: 403 },
        });
    });
});
