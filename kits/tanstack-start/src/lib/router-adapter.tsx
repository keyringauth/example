import {
    errorMessage,
    request,
    useForm,
    type Answer,
    type Destination,
} from '@keyringjs/keyring/react-headless';
import {
    useRouteContext,
    useRouter,
    useRouterState,
    type AnyRouter,
} from '@tanstack/react-router';
import {
    useEffect,
    useMemo,
    useRef,
    useSyncExternalStore,
    type ButtonHTMLAttributes,
    type MouseEvent,
    type ReactNode,
    type Ref,
} from 'react';
import { toast } from 'sonner';
import {
    AdapterProvider,
    type Adapter,
    type FormProps,
    type InertiaLinkProps,
    type Method,
    type Page,
    type Router,
} from '@keyringjs/ui-react/adapter';
import { toUrl } from '@keyringjs/ui-react/lib/url';
import { localPath } from '@/lib/local-path';
import {
    carryOver,
    pagePath,
    pages,
    targetFor,
    useKeyringNavigate,
} from '@/keyring/navigate';
import {
    clearAlerts,
    setSignedInUser,
    takeIntended,
    takeNotice,
} from '@/keyring/notices';
import { useSignOut } from '@/keyring/sign-out';

/**
 * The router the shared components (the sidebar, the layouts, Keyring's
 * settings components) link and post through, the adapter they import, for
 * this app: TanStack Router's navigation, Keyring's headless forms and
 * request(), and the toaster. It stands in for what Inertia does for the
 * Inertia app:
 *
 * - `Link` is an anchor that navigates with the router, and with
 *   `as="button"`, a button that sends its method to Laravel.
 * - `Form` posts its fields with Keyring's useForm(), which goes where the
 *   answer says (a 423 to /confirm and back).
 * - An answer that stays on the page is "flashed" to it, as Keyring's
 *   redirect back flashes its status for the Inertia app: usePage() has its
 *   `status` and `statusMessage` while the user stays on that page, and the
 *   page's data loads again. Going anywhere else forgets it, as Inertia's
 *   flash lasts one page, so coming back doesn't show it again.
 * - `router.visit()` goes by Keyring's page name when it has one, such as
 *   the 423's `confirm`, to this frontend's page of that name. A URL on
 *   Laravel goes to this frontend's page of the same path.
 */

type Flash = { href: string; status: string | null; statusMessage: string };

let flash: Flash | null = null;
const listeners = new Set<() => void>();

/** Flash an answer's message to the page at `href`. Exported for its tests. */
export function setFlash(href: string, answer: Answer): void {
    // A request that worked has its message in its body.
    const message = answer.data.message ?? answer.message;

    flash =
        typeof message === 'string' && message !== ''
            ? {
                  href,
                  status:
                      typeof answer.data.status === 'string'
                          ? answer.data.status
                          : null,
                  statusMessage: message,
              }
            : null;
    listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

/**
 * Forget the flash once the app is on any other page: it's for the page
 * it was flashed to, once. Loading that page's data again, as a flash
 * does, keeps it. Exported for its tests.
 */
export function forgetFlashUnless(href: string): void {
    if (flash !== null && flash.href !== href) {
        flash = null;
        listeners.forEach((listener) => listener());
    }
}

/** Whether a click is one the router should take, not a new tab's. */
function isPlainClick(event: MouseEvent<HTMLElement>): boolean {
    return (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
    );
}

function useVisit() {
    const router = useRouter();
    const { signOut } = useSignOut();

    return async (method: Method, url: string) => {
        // Keyring answers a JSON sign out with a 204, where the Inertia app
        // is sent to the front page: useSignOut() goes there itself.
        if (method === 'post' && url === '/logout') {
            await signOut({ toast: true });
        } else if (method === 'get') {
            await router.navigate({ href: url });
        } else {
            await send(router, method, url);
        }
    };
}

/**
 * Send a write to Laravel, and go where its answer says. One that stays on
 * the page is flashed to it, and the page's data loads again. A failure
 * that goes nowhere is a toast.
 */
async function send(
    router: AnyRouter,
    method: Method,
    url: string,
): Promise<void> {
    const here = router.state.location.href;
    let answer: Answer;

    try {
        answer = await request(
            method.toUpperCase() as 'POST' | 'PUT' | 'PATCH' | 'DELETE',
            url,
        );
    } catch (error) {
        toast.error(errorMessage(error));

        return;
    }

    if (answer.to && (await go(router, answer.to))) {
        return;
    }

    if (!answer.ok) {
        toast.error(
            Object.values(answer.errors)[0] ??
                answer.message ??
                'Something went wrong.',
        );

        return;
    }

    setFlash(here, answer);
    await router.invalidate();
}

/** Go where an answer says. False when it says to stay. */
async function go(router: AnyRouter, to: Destination): Promise<boolean> {
    const here = router.state.location.href;
    const target = targetFor(to, here);

    if (target === null) {
        return false;
    }

    await carryOver(to, here);
    await router.navigate({ href: target });

    return true;
}

/**
 * The method a link sends: its own, or its Wayfinder route's, as
 * `logout()` is `{ url: '/logout', method: 'post' }`, as Inertia's Link
 * does.
 */
export function linkMethod(
    href: InertiaLinkProps['href'],
    method?: Method,
): Method {
    return method ?? (typeof href === 'object' ? href.method : 'get');
}

function Link({
    href,
    method: ownMethod,
    as = 'a',
    prefetch: _prefetch,
    onClick,
    children,
    ref,
    ...props
}: InertiaLinkProps) {
    const visit = useVisit();
    const url = toUrl(href);
    const method = linkMethod(href, ownMethod);

    if (as === 'button') {
        return (
            <button
                type="button"
                ref={ref as Ref<HTMLButtonElement>}
                {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}
                onClick={(event) => {
                    onClick?.(event);

                    if (!event.defaultPrevented) {
                        void visit(method, url);
                    }
                }}
            >
                {children}
            </button>
        );
    }

    // Another site's, or a new tab's: a plain link.
    const external = /^[a-z][a-z\d+.-]*:/i.test(url) || props.target;

    return (
        <a
            ref={ref as Ref<HTMLAnchorElement>}
            href={url}
            {...props}
            onClick={(event) => {
                onClick?.(event);

                if (!external && isPlainClick(event)) {
                    event.preventDefault();
                    void visit(method, url);
                }
            }}
        >
            {children}
        </a>
    );
}

function fields(names: boolean | string[] | undefined, form: HTMLFormElement) {
    if (!names) {
        return [];
    }

    return names === true
        ? [...form.elements].flatMap((element) =>
              'name' in element && typeof element.name === 'string'
                  ? [element.name]
                  : [],
          )
        : names;
}

function clearFields(form: HTMLFormElement, names: string[]): void {
    for (const name of names) {
        const element = form.elements.namedItem(name);

        if (element instanceof HTMLInputElement) {
            element.value = '';
        }
    }
}

/**
 * What a form sends: its fields as they are now, and nothing it sent
 * before. A field that's there more than once (checkboxes of one name),
 * or whose name ends in `[]`, is a list, as Laravel reads it from a form.
 * Exported for its tests.
 */
export function formFields(form: HTMLFormElement): Record<string, unknown> {
    const body: Record<string, unknown> = {};

    for (const [key, value] of new FormData(form)) {
        const name = key.endsWith('[]') ? key.slice(0, -2) : key;
        const existing = body[name];

        if (Array.isArray(existing)) {
            existing.push(value);
        } else if (existing !== undefined) {
            body[name] = [existing, value];
        } else {
            body[name] = key.endsWith('[]') ? [value] : value;
        }
    }

    return body;
}

function Form({
    action,
    method = 'post',
    options: _options,
    resetOnSuccess,
    resetOnError,
    onSuccess,
    children,
    ...props
}: FormProps) {
    const router = useRouter();
    const navigate = useKeyringNavigate();
    const form = useForm<Record<string, FormDataEntryValue>>({}, { navigate });
    const element = useRef<HTMLFormElement>(null);

    return (
        <form
            method="post"
            ref={element}
            {...props}
            onSubmit={async (event) => {
                event.preventDefault();

                const target = event.currentTarget;
                const here = router.state.location.href;

                const answer = await form.submit(
                    method.toUpperCase() as 'POST',
                    action,
                    { transform: () => formFields(target) },
                );

                if (!answer.ok) {
                    clearFields(target, fields(resetOnError, target));

                    // Neither a field's error nor a page to go to, such as a
                    // 429, a 419 or no answer at all: a toast, as send()
                    // does, and `error` for a form that shows it itself.
                    if (
                        Object.keys(answer.errors).length === 0 &&
                        router.state.location.href === here
                    ) {
                        toast.error(answer.message ?? 'Something went wrong.');
                    }

                    return;
                }

                clearFields(target, fields(resetOnSuccess, target));
                onSuccess?.();

                // A password hold lifted: on to the page it kept the user
                // from, with the status, as Keyring sends the Inertia app
                // there with it flashed.
                const next =
                    answer.data.status === 'password-updated'
                        ? localPath(takeIntended('change-password'))
                        : undefined;

                // Flashed once it's there, so the page it leaves (Security,
                // which toasts its own statuses) never shows it.
                if (next !== undefined) {
                    await router.navigate({ href: next });
                    setFlash(router.state.location.href, answer);

                    return;
                }

                // Still here: Keyring's answer was a status, which the page
                // shows as the Inertia app's shows its flashed status.
                if (router.state.location.href === here) {
                    takeNotice();
                    setFlash(here, answer);
                    await router.invalidate();
                }
            }}
        >
            {children({
                errors: form.errors,
                error: form.error,
                processing: form.processing,
                resetAndClearErrors: (...names) => {
                    if (element.current) {
                        clearFields(
                            element.current,
                            names.length
                                ? names
                                : fields(true, element.current),
                        );
                    }

                    form.clearErrors(...names);
                },
            })}
        </form>
    );
}

function usePage(): Page {
    const url = useRouterState({ select: (state) => state.location.href });
    const shared = useRouteContext({ from: '__root__' }).me.shared;
    const flashed = useSyncExternalStore(
        subscribe,
        () => flash,
        () => null,
    );
    const current = flashed?.href === url ? flashed : null;

    return {
        url,
        props: {
            ...shared,
            status: current?.status ?? null,
            statusMessage: current?.statusMessage ?? null,
        },
    };
}

/**
 * What was last flashed to this page, a new object each time, for a page
 * that shows each one once, such as a toast.
 */
export function useFlashed(): Flash | null {
    const url = useRouterState({ select: (state) => state.location.href });
    const flashed = useSyncExternalStore(
        subscribe,
        () => flash,
        () => null,
    );

    return flashed?.href === url ? flashed : null;
}

/** Go to this frontend's page for one of Keyring's, by its name. */
function goToPage(router: AnyRouter, page: string): void {
    if (!pagePath(page)) {
        fail(`No page here for Keyring's "${page}".`);

        return;
    }

    void go(router, {
        page,
        redirect: null,
        status: null,
        httpStatus: null,
        answer: {},
    });
}

/**
 * A visit that can't go anywhere fails where the user sees it, and in the
 * console for whoever's working on the app, rather than doing nothing.
 */
function fail(reason: string): void {
    console.error(`router.visit(): ${reason}`);
    toast.error('Couldn’t open that page.');
}

/** The adapter's `router`, for one TanStack router. Exported for its tests. */
export function routerFor(router: AnyRouter): Router {
    return {
        visit: (href) => {
            // Keyring's name for the page, such as the 423's `confirm`:
            // this frontend's page of that name, whatever Laravel's URL is.
            if (typeof href === 'object' && href.page) {
                goToPage(router, href.page);

                return;
            }

            const url = new URL(toUrl(href), window.location.origin);

            if (url.origin !== window.location.origin) {
                // Another site's page, by a link that's only ever http(s):
                // never javascript:, data: or the like.
                if (url.protocol === 'http:' || url.protocol === 'https:') {
                    window.location.assign(url.href);
                } else {
                    fail(`${url.protocol} URLs aren't followed.`);
                }

                return;
            }

            if (
                url.pathname === '/backend' ||
                url.pathname.startsWith('/backend/')
            ) {
                const path = url.pathname.slice('/backend'.length) || '/';
                const page = Object.keys(pages).find(
                    (name) => pages[name] === path,
                );

                if (page) {
                    goToPage(router, page);
                } else {
                    fail(`Laravel's ${path} is no page of this app.`);
                }

                return;
            }

            void router.navigate({
                href: url.pathname + url.search + url.hash,
            });
        },
        reload: () => void router.invalidate(),
        delete: (href) => void send(router, 'delete', toUrl(href)),
        flushAll: () => clearAlerts(),
    };
}

/** Gives the shared components this app's router. */
export function RouterAdapter({ children }: { children: ReactNode }) {
    const router = useRouter();
    const user =
        useRouteContext({ from: '__root__' }).me.shared.auth.user?.id ?? null;
    const value = useMemo<Adapter>(
        () => ({ Link, Form, usePage, router: routerFor(router) }),
        [router],
    );

    const href = useRouterState({ select: (state) => state.location.href });

    useEffect(() => forgetFlashUnless(href), [href]);

    // Who the intended page a hold kept is checked against.
    useEffect(() => setSignedInUser(user), [user]);

    return <AdapterProvider value={value}>{children}</AdapterProvider>;
}
