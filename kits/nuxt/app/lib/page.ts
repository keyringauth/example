import { computed, type ComputedRef, type Ref } from 'vue';
import type { RouteLocationNormalized } from 'vue-router';
import {
    createError,
    defineNuxtRouteMiddleware,
    useHead,
    useRoute,
    useState,
} from '#imports';
import { follow, LaravelError, Redirect } from '~/keyring/navigate';
import { hydrating } from './hydrating';
import { laravelGet, pageProps } from './laravel';
import { useMe, useShared } from './me';
import { redirectTo } from './redirect';
import { title } from './title';

/**
 * What a page's middleware loaded for it: Laravel's props, or, on the
 * pages emailed links open, why the link didn't load.
 */
export type PageState<P = Record<string, any>> =
    | { props: P; error?: undefined }
    | { props?: undefined; error: { message: string; status: number | null } };

/** One page's state, by its route's name, for this request (or tab). */
function pageState<P>(name: unknown): Ref<PageState<P> | null> {
    return useState<PageState<P> | null>(
        `keyring:page:${String(name)}`,
        () => null,
    );
}

/**
 * A page's middleware: GET its JSON from Laravel every time it's visited,
 * as an Inertia visit does, on the server and in the browser, so Laravel
 * decides whether the user may see it. A page goes on with its props, and
 * anything else goes where Laravel says (keyring/navigate.ts' follow()): a
 * 423 to /confirm and back, a hold to Settings → Security with its reason.
 * Anything else that fails is Nuxt's error page, rather than an empty
 * form, or, with `emailed`, the emailed link's own (EmailedLinkError).
 */
export function loadPage(
    path: string | ((to: RouteLocationNormalized) => string),
    { emailed = false }: { emailed?: boolean } = {},
) {
    return defineNuxtRouteMiddleware(async (to) => {
        if (hydrating()) {
            return;
        }

        const state = pageState(to.name);
        const user = useMe().value?.shared.auth.user?.id ?? null;

        try {
            // One await to a statement: Nuxt keeps its context across each.
            const read = await laravelGet(
                typeof path === 'string' ? path : path(to),
            );
            const answer = await follow(read, to.fullPath, user);

            state.value = { props: pageProps(answer) };
        } catch (error) {
            if (error instanceof Redirect) {
                return redirectTo(error.href);
            }

            if (emailed) {
                state.value = {
                    error: {
                        message:
                            error instanceof Error
                                ? error.message
                                : String(error),
                        status:
                            error instanceof LaravelError ? error.status : null,
                    },
                };

                return;
            }

            if (error instanceof LaravelError) {
                throw createError({
                    statusCode: error.status ?? 502,
                    statusMessage: error.message,
                });
            }

            throw error;
        }
    });
}

/** What the page's middleware loaded for it (loadPage()). */
export function usePageState<P>(): Ref<PageState<P> | null> {
    return pageState<P>(useRoute().name);
}

/** The page's props, as loadPage() loaded them. */
export function usePageProps<P>(): ComputedRef<P> {
    const state = usePageState<P>();

    return computed(() => {
        if (!state.value?.props) {
            throw new Error('This page has not loaded its props.');
        }

        return state.value.props;
    });
}

/** The tab's title: "Log in - My App", with APP_NAME from /api/me. */
export function usePageTitle(page: string | (() => string)): void {
    const shared = useShared();

    useHead({
        title: () =>
            title(typeof page === 'string' ? page : page(), shared.value.name),
    });
}
