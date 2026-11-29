import { useRouteContext } from '@tanstack/react-router';
import type { SharedProps } from './types';

/**
 * GET /api/me, as the root route loaded it for this page: what an Inertia
 * page reads with usePage().props.
 */
export function useShared(): SharedProps {
    return useRouteContext({ from: '__root__' }).me.shared;
}
