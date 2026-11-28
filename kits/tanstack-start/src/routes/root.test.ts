import { isNotFound, rootRouteId } from '@tanstack/react-router';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';

const loadMe = vi.fn(async () => ({ shared: {}, signedOut: null }));

vi.mock('@/lib/me', () => ({ loadMe }));

const { Route: Root } = await import('./__root');

const beforeLoad = Root.options.beforeLoad as unknown as (context: {
    matches: { routeId: string }[];
}) => Promise<unknown>;

beforeEach(() => loadMe.mockClear());

describe('the root route', () => {
    test('loads /api/me for a page', async () => {
        expect(
            await beforeLoad({
                matches: [
                    { routeId: rootRouteId },
                    { routeId: '/_guest/login' },
                ],
            }),
        ).toEqual({ me: { shared: {}, signedOut: null } });
        expect(loadMe).toHaveBeenCalledOnce();
    });

    test('answers a path no route matches with a 404, without asking Laravel', async () => {
        const error = await beforeLoad({
            matches: [{ routeId: rootRouteId }],
        }).catch((caught: unknown) => caught);

        expect(isNotFound(error)).toBe(true);
        expect(loadMe).not.toHaveBeenCalled();
    });
});
