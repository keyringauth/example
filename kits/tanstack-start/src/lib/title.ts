const appName: string = import.meta.env.VITE_APP_NAME || 'Laravel';

/** A page's <title>, as the Inertia app writes it. */
export function title(page?: string): string {
    return page ? `${page} - ${appName}` : appName;
}
