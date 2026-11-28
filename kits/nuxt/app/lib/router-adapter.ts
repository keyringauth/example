import {
    errorMessage,
    request,
    useForm,
    type Answer,
    type Destination,
} from '@keyringjs/keyring/vue-headless';
import {
    computed,
    defineComponent,
    h,
    reactive,
    ref,
    shallowRef,
    type PropType,
} from 'vue';
import { useRouter, type Router as VueRouter } from 'vue-router';
import { toast } from 'vue-sonner';
import type {
    Adapter,
    FormRenderProps,
    Href,
    Method,
    Page,
    Router,
} from '@keyringjs/ui-vue/adapter';
import { toUrl } from '@keyringjs/ui-vue/lib/url';
import {
    carryOver,
    pagePath,
    pages,
    targetFor,
    useKeyringNavigate,
} from '~/keyring/navigate';
import { clearAlerts, takeIntended, takeNotice } from '~/keyring/notices';
import { useSignOut } from '~/keyring/sign-out';
import { localPath } from './local-path';
import { useShared } from './me';

/**
 * The router the shared components (the sidebar, the layouts, Keyring's
 * settings components) link and post through, the adapter they import, for
 * this app: Vue Router's navigation, Keyring's headless forms and
 * request(), and the toaster. It stands in for what Inertia does for an
 * Inertia app:
 *
 * - `Link` is an anchor that navigates with the router, and with
 *   `as="button"`, a button that sends its method to Laravel.
 * - `Form` posts its fields with Keyring's useForm(), which goes where the
 *   answer says (a 423 to /confirm and back).
 * - An answer that stays on the page is "flashed" to it, as Keyring's
 *   redirect back flashes its status for an Inertia app: usePage() has its
 *   `status` and `statusMessage` while the user stays on that page, and the
 *   page's data loads again. Going anywhere else forgets it, as Inertia's
 *   flash lasts one page, so coming back doesn't show it again.
 * - `router.visit()` goes by Keyring's page name when it has one, such as
 *   the 423's `confirm`, to this frontend's page of that name. A URL on
 *   Laravel goes to this frontend's page of the same path.
 *
 * The flash only ever changes in the browser, where there's one visitor:
 * every write it follows is sent from there.
 */

export type Flash = {
    href: string;
    status: string | null;
    statusMessage: string;
};

const flash = shallowRef<Flash | null>(null);

/** Flash an answer's message to the page at `href`. Exported for its tests. */
export function setFlash(href: string, answer: Answer): void {
    if (import.meta.server) {
        return;
    }

    // A request that worked has its message in its body.
    const message = answer.data.message ?? answer.message;

    flash.value =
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
}

/**
 * Forget the flash once the app is on any other page: it's for the page
 * it was flashed to, once. Loading that page's data again, as a flash
 * does, keeps it. Exported for its tests.
 */
export function forgetFlashUnless(href: string): void {
    if (flash.value !== null && flash.value.href !== href) {
        flash.value = null;
    }
}

/**
 * Load the current page's data again: the same location, navigated to
 * again, so /api/me and the page's middleware run as they do on any
 * visit, and go where Laravel says if it's no longer the page's.
 */
export async function reloadPage(router: VueRouter): Promise<void> {
    const { path, query, hash } = router.currentRoute.value;

    await router.replace({ path, query, hash, force: true });
}

/**
 * Go to a path on this site with the router, or, when it's the page that's
 * open already, load that page again, as a link to the page you're on does
 * in a browser, and in the Inertia and TanStack kits: Vue Router does
 * nothing at all for a push to where it already is.
 */
async function goTo(router: VueRouter, href: string): Promise<void> {
    const base = 'http://frontend.invalid';
    const to = new URL(href, base);
    const here = new URL(router.currentRoute.value.fullPath, base);

    if (
        to.pathname === here.pathname &&
        to.search === here.search &&
        to.hash === here.hash
    ) {
        await reloadPage(router);
    } else {
        await router.push(href);
    }
}

/** Whether a click is one the router should take, not a new tab's. */
function isPlainClick(event: MouseEvent): boolean {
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
        // Keyring answers a JSON sign out with a 204, where an Inertia app
        // is sent to the front page: useSignOut() goes there itself.
        if (method === 'post' && url === '/logout') {
            await signOut({ toast: true });
        } else if (method === 'get') {
            await goTo(router, url);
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
    router: VueRouter,
    method: Method,
    url: string,
): Promise<void> {
    const here = router.currentRoute.value.fullPath;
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
    await reloadPage(router);
}

/** Go where an answer says. False when it says to stay. */
async function go(router: VueRouter, to: Destination): Promise<boolean> {
    const here = router.currentRoute.value.fullPath;
    const target = targetFor(to, here);

    if (target === null) {
        return false;
    }

    await carryOver(to, here);
    await router.push(target);

    return true;
}

/**
 * The method a link sends: its own, or its Wayfinder route's, as
 * `logout()` is `{ url: '/logout', method: 'post' }`, as Inertia's Link
 * does.
 */
export function linkMethod(href: Href, method?: Method): Method {
    return method ?? (typeof href === 'object' ? href.method : 'get');
}

/** Call a click listener a parent gave, one or several. */
function callListeners(listeners: unknown, event: MouseEvent): void {
    for (const listener of Array.isArray(listeners) ? listeners : [listeners]) {
        if (typeof listener === 'function') {
            listener(event);
        }
    }
}

export const Link = defineComponent({
    name: 'RouterLink',
    inheritAttrs: false,
    props: {
        href: {
            type: [String, Object] as PropType<Href>,
            required: true,
        },
        method: { type: String as PropType<Method>, default: undefined },
        as: { type: String as PropType<'a' | 'button'>, default: 'a' },
        prefetch: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const visit = useVisit();

        return () => {
            const url = toUrl(props.href);
            const method = linkMethod(props.href, props.method);
            const { onClick, ...rest } = attrs;

            if (props.as === 'button') {
                return h(
                    'button',
                    {
                        type: 'button',
                        ...rest,
                        onClick: (event: MouseEvent) => {
                            callListeners(onClick, event);

                            if (!event.defaultPrevented) {
                                void visit(method, url);
                            }
                        },
                    },
                    slots.default?.(),
                );
            }

            // Another site's, or a new tab's: a plain link.
            const external = /^[a-z][a-z\d+.-]*:/i.test(url) || !!rest.target;

            return h(
                'a',
                {
                    href: url,
                    ...rest,
                    onClick: (event: MouseEvent) => {
                        callListeners(onClick, event);

                        if (!external && isPlainClick(event)) {
                            event.preventDefault();
                            void visit(method, url);
                        }
                    },
                },
                slots.default?.(),
            );
        };
    },
});

function fields(names: boolean | string[] | undefined, form: HTMLFormElement) {
    if (!names) {
        return [];
    }

    return names === true
        ? [...form.elements].flatMap((element) =>
              'name' in element &&
              typeof element.name === 'string' &&
              element.name !== ''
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
            // v-model on the field hears it, as if it were typed.
            element.dispatchEvent(new Event('input', { bubbles: true }));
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

export const Form = defineComponent({
    name: 'RouterForm',
    inheritAttrs: false,
    props: {
        action: { type: String, required: true },
        method: { type: String as PropType<Method>, default: 'post' },
        options: {
            type: Object as PropType<{ preserveScroll?: boolean }>,
            default: undefined,
        },
        resetOnSuccess: {
            type: [Boolean, Array] as PropType<boolean | string[]>,
            default: false,
        },
        resetOnError: {
            type: [Boolean, Array] as PropType<boolean | string[]>,
            default: false,
        },
    },
    emits: ['success'],
    setup(props, { attrs, slots, emit }) {
        const router = useRouter();
        const navigate = useKeyringNavigate();
        const form = useForm({}, { navigate });
        const element = ref<HTMLFormElement | null>(null);

        async function submit(event: Event): Promise<void> {
            event.preventDefault();

            const target = event.currentTarget as HTMLFormElement;
            const here = router.currentRoute.value.fullPath;

            const answer = await form.submit(
                props.method.toUpperCase() as 'POST',
                props.action,
                { transform: () => formFields(target) },
            );

            if (!answer.ok) {
                clearFields(target, fields(props.resetOnError, target));

                // Neither a field's error nor a page to go to, such as a
                // 429, a 419 or no answer at all: a toast, as send() does,
                // and `error` for a form that shows it itself.
                if (
                    Object.keys(answer.errors).length === 0 &&
                    router.currentRoute.value.fullPath === here
                ) {
                    toast.error(answer.message ?? 'Something went wrong.');
                }

                return;
            }

            clearFields(target, fields(props.resetOnSuccess, target));
            emit('success');

            // A password hold lifted: on to the page it kept the user from,
            // with the status, as Keyring sends an Inertia app there with it
            // flashed.
            const next =
                answer.data.status === 'password-updated'
                    ? localPath(takeIntended('change-password'))
                    : undefined;

            // Flashed once it's there, so the page it leaves (Security,
            // which toasts its own statuses) never shows it.
            if (next !== undefined) {
                await router.push(next);
                setFlash(router.currentRoute.value.fullPath, answer);

                return;
            }

            // Still here: Keyring's answer was a status, which the page
            // shows as an Inertia app's shows its flashed status.
            if (router.currentRoute.value.fullPath === here) {
                takeNotice();
                setFlash(here, answer);
                await reloadPage(router);
            }
        }

        const slotProps = reactive({
            errors: computed(() => form.errors),
            error: computed(() => form.error),
            processing: computed(() => form.processing),
            resetAndClearErrors: (...names: string[]) => {
                if (element.value) {
                    clearFields(
                        element.value,
                        names.length ? names : fields(true, element.value),
                    );
                }

                form.clearErrors(...names);
            },
        }) as FormRenderProps;

        return () =>
            h(
                'form',
                {
                    method: 'post',
                    ref: element,
                    ...attrs,
                    onSubmit: submit,
                },
                slots.default?.(slotProps),
            );
    },
});

/** The page, as the shared components read it with usePage(). */
export function usePage(): Page {
    const router = useRouter();
    const shared = useShared();
    const url = computed(() => router.currentRoute.value.fullPath);

    return reactive({
        url,
        props: computed(() => {
            const current =
                flash.value?.href === url.value ? flash.value : null;

            return {
                ...shared.value,
                status: current?.status ?? null,
                statusMessage: current?.statusMessage ?? null,
            };
        }),
    }) as Page;
}

/**
 * What was last flashed to this page, a new object each time, for a page
 * that shows each one once, such as a toast.
 */
export function useFlashed() {
    const router = useRouter();

    return computed(() =>
        flash.value?.href === router.currentRoute.value.fullPath
            ? flash.value
            : null,
    );
}

/** Go to this frontend's page for one of Keyring's, by its name. */
function goToPage(router: VueRouter, page: string): void {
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

/** The adapter's `router`, for one Vue router. Exported for its tests. */
export function routerFor(router: VueRouter): Router {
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

            void goTo(router, url.pathname + url.search + url.hash);
        },
        reload: () => void reloadPage(router),
        delete: (href) => void send(router, 'delete', toUrl(href)),
        flushAll: () => clearAlerts(),
    };
}

/** The adapter the shared components get, for this app's router. */
export function adapterFor(router: VueRouter): Adapter {
    return { Link, Form, usePage, router: routerFor(router) };
}
