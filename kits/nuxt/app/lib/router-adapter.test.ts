// @vitest-environment happy-dom
import { configureRequests } from '@keyringjs/keyring/vue-headless';
import { mount, type VueWrapper } from '@vue/test-utils';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import { defineComponent, h, nextTick, ref, type App } from 'vue';
import type { Router as VueRouter } from 'vue-router';
import { Form, Link, usePage, type Page } from '@keyringjs/ui-vue/adapter';

const toastError = vi.fn();
const takeIntended = vi.fn((_hold: string): string | null => null);
const takeNotice = vi.fn();

vi.mock('vue-sonner', () => ({
    toast: { error: toastError, success: vi.fn() },
}));
vi.mock('~/keyring/notices', () => ({
    clearAlerts: vi.fn(),
    forgetIntended: vi.fn(async () => {}),
    getSignedInUser: () => 1,
    rememberAlerts: vi.fn(),
    setIntended: vi.fn(async () => {}),
    setNotice: vi.fn(async () => {}),
    setSignedInUser: vi.fn(),
    takeIntended,
    takeNotice,
}));

const shared = { name: 'App', auth: { user: null }, sidebarOpen: true };

vi.mock('~/lib/me', () => ({
    useMe: () => ref({ shared, signedOut: null }),
    useShared: () => ref(shared),
}));

/** Where the one Vue router is, as the components see it. */
function location(fullPath: string) {
    const [path, search = ''] = fullPath.split('?');

    return {
        fullPath,
        path,
        query: Object.fromEntries(new URLSearchParams(search)),
        hash: '',
    };
}

/** The router, and what it was asked to do: push() goes, replace() reloads. */
const router = {
    currentRoute: ref(location('/settings/profile')),
    push: vi.fn(async (href: string) => {
        router.currentRoute.value = location(href);
    }),
    replace: vi.fn(async (_to: unknown) => {}),
};

vi.mock('vue-router', () => ({ useRouter: () => router }));

const { formFields, linkMethod, routerFor, setFlash, forgetFlashUnless } =
    await import('./router-adapter');
const { default: adapterPlugin } = await import('~/plugins/adapter');

/** Laravel's answers, in order, and what each request sent. */
const answers: Array<{ status: number; body: unknown }> = [];
const sent: Array<{ method: string; url: string; body: unknown }> = [];

configureRequests({
    fetch: async (url, init) => {
        sent.push({
            method: init.method ?? 'GET',
            url,
            body:
                typeof init.body === 'string'
                    ? JSON.parse(init.body)
                    : undefined,
        });

        const { status, body } = answers.shift() ?? { status: 200, body: {} };

        return new Response(status === 204 ? null : JSON.stringify(body), {
            status,
            headers: { 'Content-Type': 'application/json' },
        });
    },
});

let wrapper: VueWrapper | null = null;

/** Mount a component the way the app has it: with the adapter plugin. */
function render(component: ReturnType<typeof defineComponent>) {
    wrapper = mount(component, {
        attachTo: document.body,
        global: {
            plugins: [
                (app: App) => adapterPlugin.setup!({ vueApp: app } as never),
            ],
        },
    });

    return wrapper;
}

/** The router arriving at `href`. */
async function arrive(href: string): Promise<void> {
    router.currentRoute.value = location(href);
    await nextTick();
}

/** Whether the page's data was loaded again: the same place, forced. */
function reloaded(): boolean {
    return router.replace.mock.calls.some(
        ([to]) => (to as { force?: boolean }).force === true,
    );
}

async function submit(form: HTMLFormElement): Promise<void> {
    form.requestSubmit();
    // The submit handler awaits the request, then the navigation.
    await vi.waitFor(() => expect(sent.length).toBeGreaterThan(0));
    await new Promise((done) => setTimeout(done, 0));
    await nextTick();
}

beforeEach(() => {
    router.currentRoute.value = location('/settings/profile');
    router.push.mockClear();
    router.replace.mockClear();
    toastError.mockReset();
    takeIntended.mockReset().mockReturnValue(null);
    takeNotice.mockReset();
    answers.length = 0;
    sent.length = 0;
});

afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    // Leave no flash for the next test.
    forgetFlashUnless('/elsewhere');
});

const vueRouter = router as unknown as VueRouter;

describe("the shared components' router", () => {
    test('visits a page of this app with the router', () => {
        routerFor(vueRouter).visit('/login');

        expect(router.push).toHaveBeenCalledWith('/login');
    });

    test('visiting the page that is open loads it again', async () => {
        router.currentRoute.value = location('/settings/profile?tab=1');

        routerFor(vueRouter).visit('/settings/profile?tab=1');
        await vi.waitFor(() => expect(reloaded()).toBe(true));

        expect(router.push).not.toHaveBeenCalled();
    });

    test("goes by Keyring's page, not Laravel's URL, and comes back", async () => {
        router.currentRoute.value = location('/settings/security');

        routerFor(vueRouter).visit({
            url: 'https://laravel.example/somewhere/else',
            method: 'get',
            page: 'confirm',
        });
        await vi.waitFor(() => expect(router.push).toHaveBeenCalled());

        expect(router.push).toHaveBeenCalledWith(
            '/confirm?redirect=%2Fsettings%2Fsecurity',
        );
    });

    test("visits this frontend's confirm page for Laravel's, and comes back", async () => {
        router.currentRoute.value = location('/settings/security');

        routerFor(vueRouter).visit(`${window.location.origin}/backend/confirm`);
        await vi.waitFor(() => expect(router.push).toHaveBeenCalled());

        expect(router.push).toHaveBeenCalledWith(
            '/confirm?redirect=%2Fsettings%2Fsecurity',
        );
    });

    test('a page of Laravel this app has none of fails where it shows', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const visit = routerFor(vueRouter).visit;

        visit(`${window.location.origin}/backend/settings/nowhere`);
        visit({ url: '/backend/x', method: 'get', page: 'nowhere' });

        expect(toastError).toHaveBeenCalledTimes(2);
        expect(router.push).not.toHaveBeenCalled();
        error.mockRestore();
    });

    test('never follows a javascript: or data: URL', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const assign = vi.fn();
        const original = window.location;

        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { origin: original.origin, assign },
        });

        try {
            const visit = routerFor(vueRouter).visit;

            visit('javascript:alert(1)');
            visit('data:text/html,<script>alert(1)</script>');

            expect(assign).not.toHaveBeenCalled();
            expect(toastError).toHaveBeenCalledTimes(2);

            visit('https://elsewhere.example/page');

            expect(assign).toHaveBeenCalledWith(
                'https://elsewhere.example/page',
            );
        } finally {
            Object.defineProperty(window, 'location', {
                configurable: true,
                value: original,
            });
            error.mockRestore();
        }
    });

    test('a write that stays here reloads the page', async () => {
        answers.push({
            status: 200,
            body: { status: 'device-revoked', message: 'Signed out.' },
        });

        routerFor(vueRouter).delete('/user/devices/1');
        await vi.waitFor(() => expect(reloaded()).toBe(true));

        expect(sent[0]).toMatchObject({
            method: 'DELETE',
            url: '/user/devices/1',
        });
        expect(router.push).not.toHaveBeenCalled();
    });

    test('a write that needs a fresh verification goes to confirm', async () => {
        router.currentRoute.value = location('/settings/security');
        answers.push({
            status: 423,
            body: {
                message: 'Confirm it’s you.',
                page: 'confirm',
                redirect: 'http://localhost/backend/confirm',
            },
        });

        routerFor(vueRouter).delete('/user/devices/1');
        await vi.waitFor(() => expect(router.push).toHaveBeenCalled());

        expect(router.push).toHaveBeenCalledWith(
            '/confirm?redirect=%2Fsettings%2Fsecurity',
        );
        expect(reloaded()).toBe(false);
    });

    test('a write that fails and goes nowhere is a toast', async () => {
        answers.push({ status: 429, body: { message: 'Too Many Attempts.' } });

        routerFor(vueRouter).delete('/user/email');
        await vi.waitFor(() => expect(toastError).toHaveBeenCalled());

        expect(toastError).toHaveBeenCalledWith('Too Many Attempts.');
        expect(reloaded()).toBe(false);
    });
});

describe('a flash', () => {
    const cancelled = {
        ok: true,
        data: {
            status: 'email-change-cancelled',
            message: 'The email change was cancelled.',
        },
        errors: {},
        message: null,
        error: null,
        to: null,
    };

    /** A page that shows what usePage() gives it. */
    function shown(): { page: () => Page } {
        let page: Page | null = null;

        render(
            defineComponent({
                setup() {
                    const shown = usePage();

                    page = shown;

                    return () => h('p', String(shown.props.statusMessage));
                },
            }),
        );

        return { page: () => page! };
    }

    test("is the page's status while it stays there", () => {
        setFlash('/settings/profile', cancelled);

        const { page } = shown();

        expect(page().props).toMatchObject({
            status: 'email-change-cancelled',
            statusMessage: 'The email change was cancelled.',
        });
    });

    test('is gone once the user goes anywhere else, and stays gone on the way back', async () => {
        setFlash('/settings/profile', cancelled);

        const { page } = shown();

        // Loading the same page's data again keeps it.
        await arrive('/settings/profile');
        expect(page().props.statusMessage).toBe(
            'The email change was cancelled.',
        );

        await arrive('/settings/appearance');
        await arrive('/settings/profile');

        expect(page().props.statusMessage).toBeNull();
    });
});

describe("the adapter's Form", () => {
    /** A form with a name and a list, as the shared components write one. */
    function nameForm(extra = ref(true), errors: Array<string | null> = []) {
        return defineComponent({
            setup() {
                return () =>
                    h(
                        Form,
                        {
                            action: '/settings/profile',
                            method: 'patch',
                            resetOnError: true,
                        },
                        {
                            default: (form: {
                                errors: Record<string, string>;
                                error: string | null;
                            }) => {
                                errors.push(form.error);

                                return [
                                    h('input', {
                                        name: 'name',
                                        value: 'Taylor',
                                    }),
                                    extra.value
                                        ? h('input', {
                                              name: 'nickname',
                                              value: 'T',
                                          })
                                        : null,
                                    h('input', {
                                        type: 'checkbox',
                                        name: 'tags[]',
                                        value: 'a',
                                        checked: true,
                                    }),
                                    h('input', {
                                        type: 'checkbox',
                                        name: 'tags[]',
                                        value: 'b',
                                        checked: true,
                                    }),
                                    h(
                                        'span',
                                        { 'data-error': '' },
                                        form.errors.name,
                                    ),
                                ];
                            },
                        },
                    );
            },
        });
    }

    const form = () => wrapper!.find('form').element as HTMLFormElement;

    test('posts before it hydrates, never a GET', () => {
        render(nameForm());

        expect(form().getAttribute('method')).toBe('post');
    });

    test('sends the fields it has now, with a list as a list', async () => {
        const extra = ref(true);

        answers.push({
            status: 200,
            body: { status: 'saved', message: 'Saved.' },
        });

        render(nameForm(extra));
        await submit(form());

        expect(sent[0]).toEqual({
            method: 'PATCH',
            url: '/settings/profile',
            body: { name: 'Taylor', nickname: 'T', tags: ['a', 'b'] },
        });

        // Without the field, it's not sent again.
        sent.length = 0;
        answers.push({ status: 200, body: {} });
        extra.value = false;
        await nextTick();
        await submit(form());

        expect(sent[0].body).toEqual({ name: 'Taylor', tags: ['a', 'b'] });
    });

    test("a status that stays here is flashed, and the page's data loaded again", async () => {
        answers.push({
            status: 200,
            body: { status: 'saved', message: 'Saved.' },
        });

        render(nameForm());
        await submit(form());

        expect(reloaded()).toBe(true);
        expect(router.push).not.toHaveBeenCalled();
        expect(toastError).not.toHaveBeenCalled();
    });

    test("a field's error shows on the field, not in a toast", async () => {
        answers.push({
            status: 422,
            body: {
                message: 'The name is too long.',
                errors: { name: ['The name is too long.'] },
            },
        });

        render(nameForm());
        await submit(form());

        expect(wrapper!.find('[data-error]').text()).toBe(
            'The name is too long.',
        );
        expect(toastError).not.toHaveBeenCalled();
    });

    test('a failure that goes nowhere is a toast, and the form’s `error`', async () => {
        const errors: Array<string | null> = [];

        answers.push({ status: 429, body: { message: 'Too Many Attempts.' } });

        render(nameForm(ref(true), errors));
        await submit(form());

        expect(toastError).toHaveBeenCalledWith('Too Many Attempts.');
        expect(errors.at(-1)).toBe('Too Many Attempts.');
        expect(router.push).not.toHaveBeenCalled();
    });

    test('a 423 goes to confirm, without a toast', async () => {
        answers.push({
            status: 423,
            body: {
                message: 'Confirm it’s you.',
                page: 'confirm',
                redirect: 'http://localhost/backend/confirm',
            },
        });

        render(nameForm());
        await submit(form());

        expect(router.push).toHaveBeenCalledWith(
            '/confirm?redirect=%2Fsettings%2Fprofile',
        );
        expect(toastError).not.toHaveBeenCalled();
    });

    test('a lifted password hold carries on to the page it kept, with the status', async () => {
        router.currentRoute.value = location('/settings/security');
        takeIntended.mockImplementation((hold) =>
            hold === 'change-password' ? '/settings/profile' : null,
        );
        answers.push({
            status: 200,
            body: {
                status: 'password-updated',
                message: 'Your password has been changed.',
            },
        });

        render(nameForm());
        await submit(form());

        expect(takeIntended).toHaveBeenCalledWith('change-password');
        expect(router.push).toHaveBeenCalledWith('/settings/profile');

        // The page it goes to shows the status.
        wrapper!.unmount();

        let page: Page | null = null;

        render(
            defineComponent({
                setup() {
                    page = usePage();

                    return () => null;
                },
            }),
        );
        expect(page!.props.statusMessage).toBe(
            'Your password has been changed.',
        );
    });

    test('a password changed without a hold stays here', async () => {
        router.currentRoute.value = location('/settings/security');
        answers.push({
            status: 200,
            body: {
                status: 'password-updated',
                message: 'Your password has been changed.',
            },
        });

        render(nameForm());
        await submit(form());

        expect(router.push).not.toHaveBeenCalled();
        expect(reloaded()).toBe(true);
    });
});

describe("the adapter's Link", () => {
    const appearance = defineComponent({
        setup: () => () =>
            h(Link, { href: '/settings/appearance' }, () => 'Appearance'),
    });

    test('navigates with the router on a plain click', async () => {
        render(appearance);

        const link = wrapper!.find('a').element;

        expect(link.getAttribute('href')).toBe('/settings/appearance');

        link.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true }),
        );

        expect(router.push).toHaveBeenCalledWith('/settings/appearance');
    });

    test('to the page that is open loads it again', async () => {
        router.currentRoute.value = location('/settings/appearance');
        render(appearance);

        wrapper!
            .find('a')
            .element.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true }),
            );
        await vi.waitFor(() => expect(reloaded()).toBe(true));

        expect(router.push).not.toHaveBeenCalled();
    });

    test('leaves a click for a new tab to the browser', () => {
        render(appearance);

        const click = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            metaKey: true,
        });

        wrapper!.find('a').element.dispatchEvent(click);

        expect(router.push).not.toHaveBeenCalled();
        expect(click.defaultPrevented).toBe(false);
    });

    test('as a button, sends its method to Laravel', async () => {
        answers.push({
            status: 200,
            body: { status: 'verification-link-sent', message: 'Sent.' },
        });

        render(
            defineComponent({
                setup: () => () =>
                    h(
                        Link,
                        {
                            href: {
                                url: '/email/verification-notification',
                                method: 'post',
                            },
                            as: 'button',
                        },
                        () => 'Resend',
                    ),
            }),
        );

        (wrapper!.find('button').element as HTMLButtonElement).click();
        await vi.waitFor(() => expect(reloaded()).toBe(true));

        expect(sent[0]).toMatchObject({
            method: 'POST',
            url: '/email/verification-notification',
        });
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

describe("a form's fields", () => {
    test('are what it holds, lists as lists', () => {
        const element = document.createElement('form');

        element.innerHTML = `
            <input name="email" value="a@example.com">
            <input type="checkbox" name="ids" value="1" checked>
            <input type="checkbox" name="ids" value="2" checked>
            <input type="checkbox" name="only[]" value="x" checked>
            <input type="checkbox" name="unticked" value="y">
        `;

        expect(formFields(element)).toEqual({
            email: 'a@example.com',
            ids: ['1', '2'],
            only: ['x'],
        });
    });
});
