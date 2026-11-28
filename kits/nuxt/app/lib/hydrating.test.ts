import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import type { RouteLocationNormalized } from 'vue-router';
import { nuxtApp, renderAsServer, resetState } from '../../test/nuxt';

const laravelGet = vi.fn();

vi.mock('./laravel', () => ({ laravelGet, pageProps: () => ({}) }));
vi.mock('~/keyring/notices', () => ({
    forgetIntended: vi.fn(async () => {}),
    setNotice: vi.fn(async () => {}),
}));

const { hydrating } = await import('./hydrating');
const { loadPage } = await import('./page');
const { useMe } = await import('./me');
const { default: me } = await import('~/middleware/01.me.global');
const { default: auth } = await import('~/middleware/auth');

type Middleware = (
    to: RouteLocationNormalized,
    from?: RouteLocationNormalized,
) => Promise<unknown>;

const to = {
    fullPath: '/dashboard',
    name: 'dashboard',
    matched: [{ path: '/dashboard' }],
} as never;

/** The browser taking over a page the server rendered. */
function takingOver(): void {
    renderAsServer(false);
    nuxtApp.isHydrating = true;
    nuxtApp.payload.serverRendered = true;
}

beforeEach(() => {
    resetState();
    laravelGet.mockReset();
});

afterEach(() => {
    nuxtApp.isHydrating = false;
    nuxtApp.payload.serverRendered = false;
});

describe('taking over a page the server rendered', () => {
    test('is hydrating', () => {
        takingOver();

        expect(hydrating()).toBe(true);
    });

    test('is not a page the browser renders itself, or the server', () => {
        takingOver();
        nuxtApp.payload.serverRendered = false;
        expect(hydrating()).toBe(false);

        takingOver();
        renderAsServer(true);
        expect(hydrating()).toBe(false);

        takingOver();
        nuxtApp.isHydrating = false;
        expect(hydrating()).toBe(false);
    });

    // What the middleware loaded on the server came with the page, and
    // Keyring's one-off answers (a signed-out 401, a notice) were taken
    // there: asking again would lose them.
    test('runs no middleware again', async () => {
        takingOver();

        await (me as Middleware)(to);
        await (loadPage('/dashboard') as Middleware)(to);
        // No /api/me came with this page, and still no guest is sent away.
        expect(await (auth as Middleware)(to, to)).toBeUndefined();

        expect(laravelGet).not.toHaveBeenCalled();
        expect(useMe().value).toBeNull();
    });
});
