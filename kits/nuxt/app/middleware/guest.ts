import { defineNuxtRouteMiddleware } from '#imports';
import { hydrating } from '~/lib/hydrating';
import { redirectTo } from '~/lib/redirect';
import { localPath } from '~/lib/local-path';
import { useMe } from '~/lib/me';

/**
 * Keyring's sign-in and registration routes are only for guests: Laravel
 * redirects a signed-in request to them rather than answering it. So a
 * signed-in user is sent on before these pages load anything.
 */
export default defineNuxtRouteMiddleware((to) => {
    if (hydrating() || !useMe().value?.shared.auth.user) {
        return;
    }

    return redirectTo(
        localPath(searchParam(to.fullPath, 'redirect')) ?? '/dashboard',
    );
});

/** A query parameter, read as the browser reads it. */
function searchParam(fullPath: string, name: string): string | null {
    return new URL(fullPath, 'http://frontend.invalid').searchParams.get(name);
}
