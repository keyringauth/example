import {
    defineComponent,
    h,
    inject,
    type App,
    type Component,
    type InjectionKey,
} from 'vue';
import type { User } from '@keyringjs/ui-vue/types';

/**
 * What the shared components need from the app's router, in the shape of
 * the part of Inertia's Vue API they use: `Link`, `Form`, `usePage()` and
 * `router`. Each app provides them once, with provideAdapter(): an Inertia
 * app could pass Inertia's own, and a headless kit passes its router's and
 * Keyring's headless forms. The names are Inertia's, so an Inertia kit's
 * export can import these from @inertiajs/vue3 instead, unchanged.
 */

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'query';

/**
 * Where a link goes: a path, or a Wayfinder route (`dashboard()`). A route
 * can name Keyring's page for it too, such as `confirm` for a 423's
 * `redirect`: Inertia goes to the URL, a headless kit to its own page of
 * that name, since the URL is Laravel's.
 */
export type Href = string | { url: string; method: Method; page?: string };

/**
 * The props of `Link`. Anything else, such as `class` or `target`, goes on
 * the anchor (or the button) as it is.
 */
export type InertiaLinkProps = {
    href: Href;
    /** With `as="button"`, the method the button sends. */
    method?: Method;
    as?: 'a' | 'button';
    /** Load the page before it's clicked, where the router can. */
    prefetch?: boolean;
};

/** What `Form`'s default slot gets. */
export type FormRenderProps = {
    /** The first message for each field Laravel refused. */
    errors: Record<string, string>;
    /**
     * A headless kit's: why the form failed when it's no field's, such as
     * a 429 or no answer at all, which it also shows in a toast. Inertia's
     * Form has none, so the shared components don't read it.
     */
    error?: string | null;
    processing: boolean;
    resetAndClearErrors: (...fields: string[]) => void;
};

/**
 * The props of `Form`. Anything else, such as `class`, goes on the
 * <form>. It emits `success` once a submit worked.
 */
export type FormProps = {
    action: string;
    method?: Method;
    options?: { preserveScroll?: boolean };
    /** Empty the form (or these fields) once it worked. */
    resetOnSuccess?: boolean | string[];
    /** Empty the form (or these fields) when it didn't. */
    resetOnError?: boolean | string[];
};

/**
 * The props every page shares: Inertia's shared props, or a headless
 * kit's GET /api/me.
 */
export type SharedProps = {
    name: string;
    auth: { user: User | null };
    sidebarOpen: boolean;
    [key: string]: unknown;
};

export type Page<P = Record<string, unknown>> = {
    /** The current page's path, with its query. */
    url: string;
    props: SharedProps & P;
};

export type VisitOptions = { preserveScroll?: boolean };

export type Router = {
    /** Go to a page. */
    visit: (href: Href, options?: VisitOptions) => void;
    /** Load the current page's data again. */
    reload: (options?: VisitOptions) => void;
    /** Send a DELETE, then go where the answer says. */
    delete: (href: Href, options?: VisitOptions) => void;
    /** Forget anything kept for the signed-in user, before signing out. */
    flushAll: () => void;
};

export type Adapter = {
    /** Takes InertiaLinkProps, and a default slot. */
    Link: Component;
    /** Takes FormProps, and a default slot with FormRenderProps. */
    Form: Component;
    /** A reactive page, as Inertia's usePage() gives it. */
    usePage: () => Page;
    router: Router;
};

const adapterKey: InjectionKey<Adapter> = Symbol('keyring-ui-adapter');

let current: Adapter | null = null;

function adapter(): Adapter {
    if (!current) {
        throw new Error('No router adapter: call provideAdapter() first.');
    }

    return current;
}

function useAdapter(): Adapter {
    const value = inject(adapterKey, null);

    if (!value) {
        throw new Error('No router adapter: call provideAdapter() first.');
    }

    return value;
}

/**
 * Gives the shared components the app's router. `router` is also kept for
 * calls made outside a component, such as after a request comes back:
 * that's only ever in the browser, where there's one app. On the server,
 * where one process renders every visitor's page, it's never kept, so no
 * visitor's request can reach another's.
 */
export function provideAdapter(app: App, value: Adapter): void {
    app.provide(adapterKey, value);

    if (typeof window !== 'undefined') {
        current = value;
    }
}

export const Link = defineComponent({
    name: 'Link',
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        const { Link: AppLink } = useAdapter();

        return () => h(AppLink, attrs, slots);
    },
});

export const Form = defineComponent({
    name: 'Form',
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        const { Form: AppForm } = useAdapter();

        return () => h(AppForm, attrs, slots);
    },
});

/** The page, reactive: read `page.props` and `page.url` where it's used. */
export function usePage<P = Record<string, unknown>>(): Page<P> {
    return useAdapter().usePage() as Page<P>;
}

export const router: Router = {
    visit: (href, options) => adapter().router.visit(href, options),
    reload: (options) => adapter().router.reload(options),
    delete: (href, options) => adapter().router.delete(href, options),
    flushAll: () => adapter().router.flushAll(),
};
