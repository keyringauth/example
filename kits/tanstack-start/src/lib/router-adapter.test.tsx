// @vitest-environment happy-dom
import { configureRequests } from '@keyringjs/keyring/react-headless';
import type { AnyRouter } from '@tanstack/react-router';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import type { Page } from '@keyringjs/ui-react/adapter';

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const toastError = vi.fn();
const takeIntended = vi.fn((_hold: string): string | null => null);
const takeNotice = vi.fn();

vi.mock('sonner', () => ({ toast: { error: toastError, success: vi.fn() } }));
vi.mock('@/keyring/notices', () => ({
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

/** The one TanStack router the components see: where it is, and what it was asked to do. */
const router = {
    state: { location: { href: '/settings/profile' } },
    navigate: vi.fn(async ({ href }: { href: string }) => {
        router.state.location.href = href;
    }),
    invalidate: vi.fn(async () => {}),
};

const shared = {
    name: 'App',
    auth: { user: null },
    sidebarOpen: true,
};

vi.mock('@tanstack/react-router', () => ({
    useRouter: () => router,
    useRouterState: ({
        select,
    }: {
        select: (state: typeof router.state) => unknown;
    }) => select(router.state),
    useRouteContext: () => ({ me: { shared, signedOut: null } }),
}));

const {
    formFields,
    linkMethod,
    routerFor,
    setFlash,
    forgetFlashUnless,
    RouterAdapter,
} = await import('./router-adapter');

let root: Root | null = null;
let container: HTMLElement;
let rendered: ReactNode = null;

/** The router arriving at `href`, and the page rendering there. */
async function arrive(href: string): Promise<void> {
    router.state.location.href = href;

    await act(async () => {
        root?.render(<RouterAdapter>{rendered}</RouterAdapter>);
    });
}
const { Form, Link, usePage } = await import('@keyringjs/ui-react/adapter');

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

async function render(node: ReactNode): Promise<void> {
    rendered = node;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);

    await act(async () => {
        root!.render(<RouterAdapter>{node}</RouterAdapter>);
    });
}

async function submit(form: HTMLFormElement): Promise<void> {
    await act(async () => {
        form.requestSubmit();
    });
    // The submit handler awaits the request, then the navigation.
    await act(async () => {
        await vi.waitFor(() => expect(sent.length).toBeGreaterThan(0));
    });
    await act(async () => {
        await new Promise((done) => setTimeout(done, 0));
    });
}

beforeEach(() => {
    router.state.location.href = '/settings/profile';
    router.navigate.mockClear();
    router.invalidate.mockClear();
    toastError.mockReset();
    takeIntended.mockReset().mockReturnValue(null);
    takeNotice.mockReset();
    answers.length = 0;
    sent.length = 0;
});

afterEach(() => {
    act(() => root?.unmount());
    root = null;
    container?.remove();
    // Leave no flash for the next test.
    forgetFlashUnless('/elsewhere');
});

describe("the shared components' router", () => {
    test('visits a page of this app with the router', () => {
        routerFor(router as unknown as AnyRouter).visit('/login');

        expect(router.navigate).toHaveBeenCalledWith({ href: '/login' });
    });

    test("goes by Keyring's page, not Laravel's URL, and comes back", async () => {
        router.state.location.href = '/settings/security';

        routerFor(router as unknown as AnyRouter).visit({
            url: 'https://laravel.example/somewhere/else',
            method: 'get',
            page: 'confirm',
        });
        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalled());

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/confirm?redirect=%2Fsettings%2Fsecurity',
        });
    });

    test("visits this frontend's confirm page for Laravel's, and comes back", async () => {
        router.state.location.href = '/settings/security';

        routerFor(router as unknown as AnyRouter).visit(
            `${window.location.origin}/backend/confirm`,
        );
        await vi.waitFor(() => expect(router.navigate).toHaveBeenCalled());

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/confirm?redirect=%2Fsettings%2Fsecurity',
        });
    });

    test('a page of Laravel this app has none of fails where it shows', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const visit = routerFor(router as unknown as AnyRouter).visit;

        visit(`${window.location.origin}/backend/settings/nowhere`);
        visit({ url: '/backend/x', method: 'get', page: 'nowhere' });

        expect(toastError).toHaveBeenCalledTimes(2);
        expect(router.navigate).not.toHaveBeenCalled();
        error.mockRestore();
    });

    test('never follows a javascript: or data: URL', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const assign = vi.fn();
        const location = window.location;

        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { origin: location.origin, assign },
        });

        try {
            const visit = routerFor(router as unknown as AnyRouter).visit;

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
                value: location,
            });
            error.mockRestore();
        }
    });

    test('a write that stays here reloads the page', async () => {
        answers.push({
            status: 200,
            body: { status: 'device-revoked', message: 'Signed out.' },
        });

        routerFor(router as unknown as AnyRouter).delete('/user/devices/1');
        await vi.waitFor(() => expect(router.invalidate).toHaveBeenCalled());

        expect(sent[0]).toMatchObject({
            method: 'DELETE',
            url: '/user/devices/1',
        });
        expect(router.navigate).not.toHaveBeenCalled();
    });

    test('a write that needs a fresh verification goes to confirm', async () => {
        router.state.location.href = '/settings/security';
        answers.push({
            status: 423,
            body: {
                message: 'Confirm it’s you.',
                page: 'confirm',
                redirect: 'http://localhost/backend/confirm',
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
        answers.push({ status: 429, body: { message: 'Too Many Attempts.' } });

        routerFor(router as unknown as AnyRouter).delete('/user/email');
        await vi.waitFor(() => expect(toastError).toHaveBeenCalled());

        expect(toastError).toHaveBeenCalledWith('Too Many Attempts.');
        expect(router.invalidate).not.toHaveBeenCalled();
    });
});

describe('a flash', () => {
    function Shown({ onRender }: { onRender: (page: Page) => void }) {
        onRender(usePage());

        return null;
    }

    async function show(): Promise<Page[]> {
        const seen: Page[] = [];

        await render(<Shown onRender={(page) => seen.push(page)} />);

        return seen;
    }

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

    test("is the page's status while it stays there", async () => {
        setFlash('/settings/profile', cancelled);

        const seen = await show();

        expect(seen.at(-1)?.props).toMatchObject({
            status: 'email-change-cancelled',
            statusMessage: 'The email change was cancelled.',
        });
    });

    test('is gone once the user goes anywhere else, and stays gone on the way back', async () => {
        setFlash('/settings/profile', cancelled);

        const seen = await show();

        // Loading the same page's data again keeps it.
        await arrive('/settings/profile');
        expect(seen.at(-1)?.props.statusMessage).toBe(
            'The email change was cancelled.',
        );

        await arrive('/settings/appearance');
        await arrive('/settings/profile');

        expect(seen.at(-1)?.props.statusMessage).toBeNull();
    });
});

describe("the adapter's Form", () => {
    function NameForm({
        extra = true,
        onError,
    }: {
        extra?: boolean;
        onError?: (error: string | null | undefined) => void;
    }) {
        return (
            <Form action="/settings/profile" method="patch" resetOnError>
                {({ errors, error }) => {
                    onError?.(error);

                    return (
                        <>
                            <input name="name" defaultValue="Taylor" />
                            {extra && (
                                <input name="nickname" defaultValue="T" />
                            )}
                            <input
                                type="checkbox"
                                name="tags[]"
                                value="a"
                                defaultChecked
                            />
                            <input
                                type="checkbox"
                                name="tags[]"
                                value="b"
                                defaultChecked
                            />
                            <span data-error>{errors.name}</span>
                        </>
                    );
                }}
            </Form>
        );
    }

    const form = () => container.querySelector('form')!;

    test('sends the fields it has now, with a list as a list', async () => {
        answers.push({
            status: 200,
            body: { status: 'saved', message: 'Saved.' },
        });

        await render(<NameForm />);
        await submit(form());

        expect(sent[0]).toEqual({
            method: 'PATCH',
            url: '/settings/profile',
            body: { name: 'Taylor', nickname: 'T', tags: ['a', 'b'] },
        });

        // Without the field, it's not sent again.
        sent.length = 0;
        answers.push({ status: 200, body: {} });
        await act(async () => {
            root!.render(
                <RouterAdapter>
                    <NameForm extra={false} />
                </RouterAdapter>,
            );
        });
        await submit(form());

        expect(sent[0].body).toEqual({ name: 'Taylor', tags: ['a', 'b'] });
    });

    test("a status that stays here is flashed, and the page's data loaded again", async () => {
        answers.push({
            status: 200,
            body: { status: 'saved', message: 'Saved.' },
        });

        await render(<NameForm />);
        await submit(form());

        expect(router.invalidate).toHaveBeenCalled();
        expect(router.navigate).not.toHaveBeenCalled();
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

        await render(<NameForm />);
        await submit(form());

        expect(container.querySelector('[data-error]')!.textContent).toBe(
            'The name is too long.',
        );
        expect(toastError).not.toHaveBeenCalled();
    });

    test('a failure that goes nowhere is a toast, and the form’s `error`', async () => {
        const errors: Array<string | null | undefined> = [];

        answers.push({ status: 429, body: { message: 'Too Many Attempts.' } });

        await render(<NameForm onError={(error) => errors.push(error)} />);
        await submit(form());

        expect(toastError).toHaveBeenCalledWith('Too Many Attempts.');
        expect(errors.at(-1)).toBe('Too Many Attempts.');
        expect(router.navigate).not.toHaveBeenCalled();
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

        await render(<NameForm />);
        await submit(form());

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/confirm?redirect=%2Fsettings%2Fprofile',
        });
        expect(toastError).not.toHaveBeenCalled();
    });

    test('a lifted password hold carries on to the page it kept, with the status', async () => {
        router.state.location.href = '/settings/security';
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

        await render(<NameForm />);
        await submit(form());

        expect(takeIntended).toHaveBeenCalledWith('change-password');
        expect(router.navigate).toHaveBeenCalledWith({
            href: '/settings/profile',
        });

        // The page it goes to shows the status.
        const seen: Page[] = [];
        function Shown() {
            seen.push(usePage());

            return null;
        }
        await act(async () => {
            root!.render(
                <RouterAdapter>
                    <Shown />
                </RouterAdapter>,
            );
        });
        expect(seen.at(-1)?.props.statusMessage).toBe(
            'Your password has been changed.',
        );
    });

    test('a password changed without a hold stays here', async () => {
        router.state.location.href = '/settings/security';
        answers.push({
            status: 200,
            body: {
                status: 'password-updated',
                message: 'Your password has been changed.',
            },
        });

        await render(<NameForm />);
        await submit(form());

        expect(router.navigate).not.toHaveBeenCalled();
        expect(router.invalidate).toHaveBeenCalled();
    });
});

describe("the adapter's Link", () => {
    test('navigates with the router on a plain click', async () => {
        await render(<Link href="/settings/appearance">Appearance</Link>);

        const link = container.querySelector('a')!;

        expect(link.getAttribute('href')).toBe('/settings/appearance');

        await act(async () => {
            link.dispatchEvent(
                new MouseEvent('click', { bubbles: true, cancelable: true }),
            );
        });

        expect(router.navigate).toHaveBeenCalledWith({
            href: '/settings/appearance',
        });
    });

    test('leaves a click for a new tab to the browser', async () => {
        await render(<Link href="/settings/appearance">Appearance</Link>);

        const click = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            metaKey: true,
        });

        await act(async () => {
            container.querySelector('a')!.dispatchEvent(click);
        });

        expect(router.navigate).not.toHaveBeenCalled();
        expect(click.defaultPrevented).toBe(false);
    });

    test('as a button, sends its method to Laravel', async () => {
        answers.push({
            status: 200,
            body: { status: 'verification-link-sent', message: 'Sent.' },
        });

        await render(
            <Link
                href={{
                    url: '/email/verification-notification',
                    method: 'post',
                }}
                as="button"
            >
                Resend
            </Link>,
        );

        await act(async () => {
            container.querySelector('button')!.click();
        });
        await vi.waitFor(() => expect(router.invalidate).toHaveBeenCalled());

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
