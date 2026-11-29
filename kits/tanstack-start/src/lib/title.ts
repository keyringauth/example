/**
 * A page's <title>, as the Inertia app writes it: "Log in - My App". The
 * app's name is APP_NAME, from /api/me, which the root route loaded into
 * the router's context (a route's `head` gets it as `match.context`).
 */
export function title(page: string | undefined, context: unknown): string {
    const name = (
        context as { me?: { shared?: { name?: unknown } } } | undefined
    )?.me?.shared?.name;
    const app = typeof name === 'string' && name !== '' ? name : 'Laravel';

    return page ? `${page} - ${app}` : app;
}
