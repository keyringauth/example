import { defineNuxtRouteMiddleware } from '#imports';
import { forgetIntended, setNotice } from '~/keyring/notices';
import { hydrating } from '~/lib/hydrating';
import { redirectTo } from '~/lib/redirect';
import { useMe } from '~/lib/me';

/**
 * The pages that need a session. A guest goes to the login page, which
 * brings them back here afterwards. When Keyring has just ended the session,
 * its message goes with them. Whatever page a hold kept for the session
 * that ended is forgotten.
 */
export default defineNuxtRouteMiddleware(async (to) => {
    const me = useMe().value;

    if (hydrating() || me?.shared.auth.user) {
        return;
    }

    await forgetIntended();

    if (me?.signedOut) {
        await setNotice({ message: me.signedOut });
    }

    return redirectTo(
        `/login?${new URLSearchParams({ redirect: to.fullPath })}`,
    );
});
