import { expect, test } from 'vite-plus/test';
import { resolveDemoPage } from '@/demo/pages';
import Dashboard from '@/pages/dashboard';
import Welcome from '@/pages/welcome';

test('a demo page without a layout gets the plain page’s', async () => {
    const dashboard = await resolveDemoPage('dashboard');

    expect(dashboard).not.toBe(Dashboard);
    expect(dashboard.layout).toBe(Dashboard.layout);

    const welcome = await resolveDemoPage('welcome');

    expect(welcome).not.toBe(Welcome);
    expect(welcome.layout).toBeUndefined();
});

test('a page the demo leaves alone is the plain one', async () => {
    expect(await resolveDemoPage('settings/profile')).toBe(
        (await import('@/pages/settings/profile')).default,
    );
    await expect(resolveDemoPage('nope')).rejects.toThrow(
        'Page not found: nope',
    );
});
