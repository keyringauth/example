import { useNuxtApp } from '#imports';

/**
 * Whether the browser is taking over a page the server rendered: the
 * middleware ran there, for this same request, and its state came with the
 * page. Running it again would load everything twice, and take Keyring's
 * one-off answers (a `signed-out` 401, a notice) before the page shows
 * them.
 */
export function hydrating(): boolean {
    const nuxtApp = useNuxtApp();

    return (
        import.meta.client &&
        nuxtApp.isHydrating === true &&
        nuxtApp.payload.serverRendered === true
    );
}
