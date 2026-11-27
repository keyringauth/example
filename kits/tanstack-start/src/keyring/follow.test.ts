import { isRedirect } from '@tanstack/react-router';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { LaravelAnswer } from '@/lib/laravel';

const setNotice = vi.fn(async () => {});
const setIntended = vi.fn(async () => {});
const forgetIntended = vi.fn(async () => {});
const rememberAlerts = vi.fn();

vi.mock('./notices', () => ({
    setNotice,
    setIntended,
    forgetIntended,
    rememberAlerts,
    getSignedInUser: () => null,
}));

const { carryOver, follow, LaravelError, targetFor } =
    await import('./navigate');

function answer(status: number, data: Record<string, any>): LaravelAnswer {
    return { ok: status < 400, status, data };
}

/** Where follow() redirected to, or what it threw. */
async function followed(
    value: LaravelAnswer,
    here = '/dashboard',
    user: number | null = 7,
) {
    try {
        return { returned: await follow(value, here, user) };
    } catch (error) {
        if (isRedirect(error)) {
            return { redirect: error.options.href };
        }

        return { threw: error };
    }
}

beforeEach(() => {
    setNotice.mockClear();
    setIntended.mockClear();
    forgetIntended.mockClear();
    rememberAlerts.mockClear();
});

describe('follow()', () => {
    test('a page goes on', async () => {
        const page = answer(200, { page: 'dashboard', props: {} });

        expect(await followed(page)).toEqual({ returned: page });
    });

    test('a status that sends the user on is a redirect, with its message', async () => {
        expect(
            await followed(
                answer(200, {
                    status: 'email-verified',
                    message: 'Verified.',
                    redirect: 'http://localhost:3765/dashboard?verified=1',
                }),
                '/email/verify/1/abc?signature=x',
            ),
        ).toEqual({ redirect: '/dashboard?verified=1' });
        expect(setNotice).toHaveBeenCalledWith({
            message: 'Verified.',
            status: 'email-verified',
        });
    });

    test("a guest's 401 goes to the login page and back", async () => {
        expect(
            await followed(answer(401, { message: 'Unauthenticated.' })),
        ).toEqual({ redirect: '/login?redirect=%2Fdashboard' });
        expect(setNotice).not.toHaveBeenCalled();
    });

    test('a hold goes to Security, with its reason', async () => {
        expect(
            await followed(
                answer(403, {
                    status: 'enroll-first',
                    message: 'Add a second factor first.',
                    redirect: 'http://localhost:3765/settings/security',
                }),
            ),
        ).toEqual({ redirect: '/settings/security' });
        expect(setNotice).toHaveBeenCalledWith({
            message: 'Add a second factor first.',
            status: 'enroll-first',
        });
        // For Security to carry on to, once a second factor gets them in:
        // this user, and this hold, only.
        expect(setIntended).toHaveBeenCalledWith({
            path: '/dashboard',
            user: 7,
            hold: 'enroll-first',
        });
    });

    test('a hold keeps nothing without a signed-in user to keep it for', async () => {
        await followed(
            answer(403, {
                status: 'change-password',
                message: 'Choose a new password first.',
                redirect: 'http://localhost:3765/settings/security',
            }),
            '/dashboard',
            null,
        );

        expect(setIntended).not.toHaveBeenCalled();
    });

    test("a hold from Security itself, or from an emailed link's page, keeps nothing", async () => {
        const hold = answer(403, {
            status: 'change-password',
            message: 'Choose a new password first.',
            redirect: 'http://localhost:3765/settings/security',
        });

        await followed(hold, '/settings/security');
        await followed(hold, '/devices/1/report?signature=secret');

        expect(setIntended).not.toHaveBeenCalled();
    });

    test('an unverified address goes to the verify-email page', async () => {
        expect(
            await followed(
                answer(403, { message: 'Your email address is not verified.' }),
            ),
        ).toEqual({ redirect: '/email/verify' });
    });

    test('a 423 goes to confirm and back', async () => {
        expect(
            await followed(
                answer(423, {
                    message: 'Confirm it’s you.',
                    page: 'confirm',
                    redirect: 'http://localhost:3765/backend/confirm',
                }),
                '/settings/security',
            ),
        ).toEqual({ redirect: '/confirm?redirect=%2Fsettings%2Fsecurity' });
    });

    test('anything else throws, with the status', async () => {
        const result = await followed(answer(429, { message: 'Too many.' }));

        expect(result.threw).toBeInstanceOf(LaravelError);
        expect((result.threw as InstanceType<typeof LaravelError>).status).toBe(
            429,
        );
        expect((await followed(answer(500, {}))).threw).toBeInstanceOf(
            LaravelError,
        );
    });

    test("an emailed link's address never rides along to the login page", async () => {
        expect(
            await followed(
                answer(401, { message: 'Unauthenticated.' }),
                '/devices/1/report?expires=1&signature=secret',
            ),
        ).toEqual({ redirect: '/login' });
    });
});

describe('carryOver()', () => {
    test('a session Keyring ended forgets the page a hold kept', async () => {
        await carryOver({
            page: 'login',
            redirect: null,
            status: 'signed-out',
            httpStatus: 401,
            answer: { message: "You've been signed out." },
        });

        expect(forgetIntended).toHaveBeenCalled();
    });

    test("a sign in's alerts are kept", async () => {
        const alerts = [{ type: 'second_factor_failed', at: 'now' }];

        await carryOver({
            page: null,
            redirect: null,
            status: 'authenticated',
            httpStatus: null,
            answer: { alerts },
        });

        expect(rememberAlerts).toHaveBeenCalledWith(alerts);
        expect(setNotice).not.toHaveBeenCalled();
    });

    test('why a sign in ran out is kept, as an error', async () => {
        await carryOver({
            page: 'login',
            redirect: null,
            status: null,
            httpStatus: 422,
            answer: { errors: { email: ['Your sign in timed out.'] } },
        });

        expect(setNotice).toHaveBeenCalledWith({
            message: 'Your sign in timed out.',
            error: true,
        });
    });

    test("a 423's message isn't kept", async () => {
        await carryOver({
            page: 'confirm',
            redirect: null,
            status: null,
            httpStatus: 423,
            answer: { message: 'Confirm it’s you.' },
        });

        expect(setNotice).not.toHaveBeenCalled();
    });

    test('a status that goes on is kept', async () => {
        await carryOver({
            page: 'login',
            redirect: null,
            status: 'registration-received',
            httpStatus: null,
            answer: { message: 'Check your email.' },
        });

        expect(setNotice).toHaveBeenCalledWith({
            message: 'Check your email.',
            status: 'registration-received',
        });
    });
});

describe('targetFor() and redirects', () => {
    test('a redirect is followed by its path only, and only a local one', () => {
        const to = (redirect: string) => ({
            page: null,
            redirect,
            status: null,
            httpStatus: null,
            answer: {},
        });

        expect(
            targetFor(to('https://elsewhere.example/settings/security'), '/'),
        ).toBe('/settings/security');
        expect(
            targetFor(to('http://localhost:3765//evil.example'), '/'),
        ).toBeNull();
    });
});
