// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import {
    clearAlerts,
    noticeCookie,
    rememberAlerts,
    takeNotice,
    useSignInAlerts,
    type SignInAlert,
} from './notices';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

function setCookie(value: string): void {
    document.cookie = `${noticeCookie(false)}=${encodeURIComponent(value)}; Path=/`;
}

afterEach(() => {
    document.cookie = `${noticeCookie(false)}=; Path=/; Max-Age=0`;
    clearAlerts();
});

describe('the notice cookie', () => {
    test('is read once', () => {
        setCookie(
            JSON.stringify({
                message: 'Check your email.',
                status: 'registration-received',
            }),
        );

        expect(takeNotice()).toEqual({
            message: 'Check your email.',
            status: 'registration-received',
            error: false,
        });
        expect(takeNotice()).toBeNull();
    });

    test("anything that isn't a notice is ignored", () => {
        setCookie('not json');
        expect(takeNotice()).toBeNull();

        setCookie(JSON.stringify({ text: 'nope' }));
        expect(takeNotice()).toBeNull();
    });

    test('is Secure, with the __Host- prefix, over HTTPS', () => {
        expect(noticeCookie(true)).toBe('__Host-keyring_notice');
        expect(noticeCookie(false)).toBe('keyring_notice');
    });
});

describe('sign-in alerts', () => {
    const alert: SignInAlert = {
        type: 'second_factor_failed',
        factor: 'totp',
        at: '2026-11-26T09:00:00+00:00',
        ip: '198.51.100.4',
    };

    function Shown({
        onRender,
    }: {
        onRender: (alerts: SignInAlert[]) => void;
    }) {
        onRender(useSignInAlerts());

        return null;
    }

    async function mount(): Promise<{
        seen: SignInAlert[][];
        unmount: () => void;
    }> {
        const seen: SignInAlert[][] = [];
        const container = document.createElement('div');
        const root = createRoot(container);

        await act(async () => {
            root.render(<Shown onRender={(alerts) => seen.push(alerts)} />);
        });

        return { seen, unmount: () => act(() => root.unmount()) };
    }

    test('show on one page only', async () => {
        rememberAlerts([alert]);

        const first = await mount();
        expect(first.seen.at(-1)).toEqual([alert]);
        first.unmount();

        const second = await mount();
        expect(second.seen.at(-1)).toEqual([]);
        second.unmount();
    });

    test("are never kept on the server, where they would be every visitor's", async () => {
        vi.stubGlobal('window', undefined);

        try {
            rememberAlerts([alert]);
        } finally {
            vi.unstubAllGlobals();
        }

        const page = await mount();
        expect(page.seen.at(-1)).toEqual([]);
        page.unmount();
    });

    test('are forgotten on sign out', async () => {
        rememberAlerts([alert]);
        clearAlerts();

        const page = await mount();
        expect(page.seen.at(-1)).toEqual([]);
        page.unmount();
    });
});
