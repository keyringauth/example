import {
    createContext,
    use,
    type AnchorHTMLAttributes,
    type ComponentType,
    type FormHTMLAttributes,
    type ReactNode,
    type Ref,
} from 'react';
import type { User } from '@keyringjs/ui-react/types';

/**
 * What the shared components need from the app's router, in the shape of
 * the part of Inertia's React API they use: `Link`, `Form`, `usePage()` and
 * `router`. Each app provides them once, with <AdapterProvider>: the
 * Inertia app passes Inertia's own, and a headless kit its router's and
 * Keyring's headless forms. The names are Inertia's, so the Inertia kit's
 * export imports these from @inertiajs/react instead, unchanged.
 */

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'query';

/**
 * Where a link goes: a path, or a Wayfinder route (`dashboard()`). A route
 * can name Keyring's page for it too, such as `confirm` for a 423's
 * `redirect`: Inertia goes to the URL, a headless kit to its own page of
 * that name, since the URL is Laravel's.
 */
export type Href = string | { url: string; method: Method; page?: string };

export type InertiaLinkProps = Omit<
    AnchorHTMLAttributes<HTMLElement>,
    'href'
> & {
    href: Href;
    /** With `as="button"`, the method the button sends. */
    method?: Method;
    as?: 'a' | 'button';
    /** Load the page before it's clicked, where the router can. */
    prefetch?: boolean;
    ref?: Ref<HTMLElement>;
};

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

export type FormProps = Omit<
    FormHTMLAttributes<HTMLFormElement>,
    'action' | 'method' | 'children' | 'onSubmit' | 'onError'
> & {
    action: string;
    method?: Method;
    options?: { preserveScroll?: boolean };
    /** Empty the form (or these fields) once it worked. */
    resetOnSuccess?: boolean | string[];
    /** Empty the form (or these fields) when it didn't. */
    resetOnError?: boolean | string[];
    onSuccess?: () => void;
    children: (form: FormRenderProps) => ReactNode;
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
    Link: ComponentType<InertiaLinkProps>;
    Form: ComponentType<FormProps>;
    usePage: () => Page;
    router: Router;
};

const AdapterContext = createContext<Adapter | null>(null);

let current: Adapter | null = null;

function adapter(): Adapter {
    if (!current) {
        throw new Error(
            'No router adapter: wrap the app in <AdapterProvider> first.',
        );
    }

    return current;
}

function useAdapter(): Adapter {
    const value = use(AdapterContext);

    if (!value) {
        throw new Error(
            'No router adapter: wrap the app in <AdapterProvider> first.',
        );
    }

    return value;
}

/**
 * Gives the shared components the app's router. `router` is also kept for
 * calls made outside a render, such as after a request comes back: it's
 * the same for everyone, so one per JavaScript process is right.
 */
export function AdapterProvider({
    value,
    children,
}: {
    value: Adapter;
    children: ReactNode;
}) {
    current = value;

    return <AdapterContext value={value}>{children}</AdapterContext>;
}

export function Link(props: InertiaLinkProps) {
    const { Link: AppLink } = useAdapter();

    return <AppLink {...props} />;
}

export function Form(props: FormProps) {
    const { Form: AppForm } = useAdapter();

    return <AppForm {...props} />;
}

export function usePage<P = Record<string, unknown>>(): Page<P> {
    return useAdapter().usePage() as Page<P>;
}

export const router: Router = {
    visit: (href, options) => adapter().router.visit(href, options),
    reload: (options) => adapter().router.reload(options),
    delete: (href, options) => adapter().router.delete(href, options),
    flushAll: () => adapter().router.flushAll(),
};
