import { defineNuxtRouteMiddleware } from '#imports';
import { hydrating } from '~/lib/hydrating';
import { loadMe, useMe } from '~/lib/me';

/**
 * Every page, on the server and in the browser, starts with /api/me:
 * who's signed in, for the layouts and the guards. Loaded again on every
 * visit, as Inertia shares its props with every page.
 */
export default defineNuxtRouteMiddleware(async () => {
    if (hydrating()) {
        return;
    }

    const me = useMe();

    me.value = await loadMe();
});
