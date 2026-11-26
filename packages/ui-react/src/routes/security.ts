/** Settings → Security, as Wayfinder's `edit()` gives it (see ./index.ts). */
export const edit = () => ({
    url: '/settings/security',
    method: 'get' as const,
});
