// @vitest-environment happy-dom
import { createEvent } from 'h3';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { defineComponent, h } from 'vue';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, test } from 'vite-plus/test';
import { renderAsServer } from '../../test/nuxt';
import {
    clearAlerts,
    forgetIntended,
    getSignedInUser,
    noticeCookie,
    rememberAlerts,
    setIntended,
    setNotice,
    setSignedInUser,
    takeNotice,
    useSignInAlerts,
    type SignInAlert,
} from './notices';

function setCookie(value: string): void {
    document.cookie = `${noticeCookie(false)}=${encodeURIComponent(value)}; Path=/`;
}

afterEach(() => {
    renderAsServer(false);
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

/** The request the server is rendering, with these cookies. */
function rendering(cookie = '') {
    const req = new IncomingMessage(new Socket());
    req.url = '/dashboard';
    req.headers = { host: 'localhost:3765', cookie };

    const event = createEvent(req, new ServerResponse(req));

    renderAsServer(true, event);

    return event;
}

describe('on the server', () => {
    test('a notice is a cookie on the page being rendered, for a minute', async () => {
        const event = rendering();

        await setNotice({ message: "You've been signed out." });

        expect(event.node.res.getHeader('set-cookie')).toBe(
            `keyring_notice=${encodeURIComponent(JSON.stringify({ message: "You've been signed out." }))}; Max-Age=60; Path=/; SameSite=Lax`,
        );
    });

    test('over HTTPS, the cookie is Secure, with the __Host- prefix', async () => {
        const event = rendering();

        Object.defineProperty(event.node.req.socket, 'encrypted', {
            value: true,
        });

        await setNotice({ message: 'Check your email.' });

        expect(String(event.node.res.getHeader('set-cookie'))).toMatch(
            /^__Host-keyring_notice=.+; Max-Age=60; Path=\/; Secure; SameSite=Lax$/,
        );
    });

    test('the page a hold kept lasts an hour, and is only forgotten when it was kept', async () => {
        const kept = rendering();

        await setIntended({
            path: '/dashboard',
            user: 7,
            hold: 'enroll-first',
        });
        expect(String(kept.node.res.getHeader('set-cookie'))).toContain(
            'keyring_intended=',
        );
        expect(String(kept.node.res.getHeader('set-cookie'))).toContain(
            'Max-Age=3600',
        );

        const none = rendering();

        await forgetIntended();
        expect(none.node.res.getHeader('set-cookie')).toBeUndefined();

        const held = rendering('keyring_intended=x');

        await forgetIntended();
        expect(String(held.node.res.getHeader('set-cookie'))).toContain(
            'keyring_intended=; Max-Age=0',
        );
    });

    test('nothing one visitor does is kept for the next', () => {
        rendering();

        setSignedInUser(7);
        rememberAlerts([{ type: 'x', factor: null, at: '', ip: null }]);

        renderAsServer(false);
        expect(getSignedInUser()).toBeNull();
        expect(mounted().text()).toBe('0');
    });
});

const alert: SignInAlert = {
    type: 'second_factor_failed',
    factor: 'totp',
    at: '2026-11-26T09:00:00+00:00',
    ip: '198.51.100.4',
};

/** A page that shows how many alerts it has. */
function mounted() {
    return mount(
        defineComponent({
            setup() {
                const alerts = useSignInAlerts();

                return () => h('p', String(alerts.value.length));
            },
        }),
    );
}

describe('sign-in alerts', () => {
    test('show on one page only', () => {
        rememberAlerts([alert]);

        const first = mounted();
        expect(first.text()).toBe('1');
        first.unmount();

        const second = mounted();
        expect(second.text()).toBe('0');
        second.unmount();
    });

    test('are forgotten on sign out', () => {
        rememberAlerts([alert]);
        clearAlerts();

        expect(mounted().text()).toBe('0');
    });
});
