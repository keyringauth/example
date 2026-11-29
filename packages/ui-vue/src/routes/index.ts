/**
 * The routes the shared components link to, as Wayfinder's functions give
 * them (`dashboard()` is `{ url: '/dashboard', method: 'get' }`), for apps
 * without Wayfinder. The Inertia kit's export uses its own, which Wayfinder
 * writes to resources/js/routes.
 */

export const home = () => ({ url: '/', method: 'get' as const });

export const dashboard = () => ({ url: '/dashboard', method: 'get' as const });

export const login = () => ({ url: '/login', method: 'get' as const });

export const logout = () => ({ url: '/logout', method: 'post' as const });
