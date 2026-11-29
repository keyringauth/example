/** Settings → Profile, as Wayfinder's `edit()` gives it (see ./index.ts). */
export const edit = () => ({
    url: '/settings/profile',
    method: 'get' as const,
});
