/**
 * A page's <title>, as the Inertia app writes it: "Log in - My App". The
 * app's name is APP_NAME, from /api/me.
 */
export function title(page: string | undefined, name: unknown): string {
    const app = typeof name === 'string' && name !== '' ? name : 'Laravel';

    return page ? `${page} - ${app}` : app;
}
