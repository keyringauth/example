import type { RouteLocationNormalized } from 'vue-router';

/** A route's path and query, without its hash: what Laravel is asked for. */
export function pathAndQuery(to: RouteLocationNormalized): string {
    return to.fullPath.replace(/#.*$/, '');
}
