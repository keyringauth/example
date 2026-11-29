// @vitest-environment happy-dom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import { nextTick } from 'vue';

const router = vi.hoisted(() => ({
    visit: vi.fn(),
    reload: vi.fn(),
    delete: vi.fn(),
    flushAll: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const keyring = vi.hoisted(() => ({
    beginEnrollment: vi.fn(),
    confirmEnrollment: vi.fn(),
    enroll: vi.fn(),
    json: vi.fn(),
    getCredential: vi.fn(),
}));

vi.mock('vue-sonner', () => ({ toast }));
vi.mock('@keyringjs/ui-vue/adapter', () => ({
    router,
    Form: { render: () => null },
}));
// Keyring's requests, answered by each test. The rest is Keyring's own,
// KeyringRequestError and the routes included.
vi.mock('@keyringjs/keyring/vue', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...keyring,
    supportsWebAuthn: () => true,
}));

const { KeyringRequestError } = await import('@keyringjs/keyring/vue');
const { default: SignInMethods } = await import('./SignInMethods.vue');

const totp = {
    factor: 'totp',
    id: 'app-1',
    name: 'Work phone',
    createdAt: '2026-01-01T00:00:00+00:00',
    lastUsedAt: null,
    isDefault: true,
};

const freeze = {
    reason: 'new-authenticator',
    until: '2026-12-04T14:32:45+00:00',
    message: 'A sign-in method was added recently.',
};

let wrapper: VueWrapper | null = null;

afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = '';
    vi.clearAllMocks();
});

async function render(props: Record<string, unknown> = {}): Promise<void> {
    wrapper = mount(SignInMethods, {
        attachTo: document.body,
        props: {
            authenticators: [],
            enrollable: ['passkey', 'totp', 'recovery'],
            hasSecondFactor: false,
            otherSessions: 0,
            mustChangePassword: false,
            ...props,
        },
    });
    await settle();
}

/** Wait for what a click set going: requests, then renders. */
async function settle(): Promise<void> {
    for (let i = 0; i < 5; i++) {
        await flushPromises();
        await nextTick();
    }
}

function button(name: string, within: ParentNode = document): HTMLElement {
    const found = [...within.querySelectorAll('button')].find(
        (element) => element.textContent?.trim() === name,
    );

    if (!found) {
        throw new Error(`No "${name}" button`);
    }

    return found;
}

function dialog(): HTMLElement | null {
    return document.querySelector('[role="dialog"]');
}

async function click(element: HTMLElement): Promise<void> {
    element.click();
    await settle();
}

/** Open a dropdown menu from its button, then choose an item. */
async function choose(trigger: HTMLElement, item: string): Promise<void> {
    trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    await settle();

    const found = [...document.querySelectorAll('[role="menuitem"]')].find(
        (element) => element.textContent?.includes(item),
    ) as HTMLElement | undefined;

    if (!found) {
        throw new Error(`No "${item}" in the menu`);
    }

    await click(found);
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
}

async function submit(form: HTMLFormElement): Promise<void> {
    form.requestSubmit();
    await settle();
}

function refusal(errors: Record<string, string[]>, data = {}) {
    return new KeyringRequestError(
        422,
        Object.values(errors)[0][0],
        errors,
        data,
    );
}

describe('adding a first second factor', () => {
    test('asks for the password first when the page says it takes one', async () => {
        keyring.beginEnrollment
            .mockRejectedValueOnce(
                refusal({ password: ['The password is incorrect.'] }),
            )
            .mockResolvedValueOnce({
                factor: 'totp',
                enrollment: { qr: '<svg></svg>', secret: 'ABC' },
            });
        await render({ passwordToAdd: ['passkey', 'totp'] });

        await choose(button('Add'), 'Authenticator app');

        expect(keyring.beginEnrollment).not.toHaveBeenCalled();
        expect(dialog()?.textContent).toContain('Enter your password');
        expect(dialog()?.textContent).toContain(
            'Enter your password to add an authenticator app.',
        );

        const password = document.getElementById(
            'password-to-add',
        ) as HTMLInputElement;
        await type(password, 'wrong');
        await submit(password.form!);

        expect(keyring.beginEnrollment).toHaveBeenLastCalledWith('totp', {
            password: 'wrong',
        });
        expect(dialog()?.textContent).toContain('The password is incorrect.');
        expect(password.getAttribute('aria-invalid')).toBe('true');
        expect(toast.error).not.toHaveBeenCalled();

        await type(password, 'right');
        await submit(password.form!);

        expect(keyring.beginEnrollment).toHaveBeenLastCalledWith('totp', {
            password: 'right',
        });
        expect(dialog()?.textContent).toContain('Add an authenticator app');
        expect(document.getElementById('password-to-add')).toBeNull();
    });

    test('sends the password with a passkey, for the beginning', async () => {
        keyring.enroll.mockResolvedValueOnce({
            authenticator: { id: 'key-1' },
            message: 'Passkey added.',
        });
        await render({ passwordToAdd: ['passkey', 'totp'] });

        await choose(button('Add'), 'Passkey');
        const password = document.getElementById(
            'password-to-add',
        ) as HTMLInputElement;
        await type(password, 'right');
        await submit(password.form!);

        expect(keyring.enroll).toHaveBeenCalledWith('passkey', {
            password: 'right',
            sign_out_others: false,
        });
        expect(toast.success).toHaveBeenCalledWith('Passkey added.');
        expect(router.reload).toHaveBeenCalled();
    });

    test('asks for it when Keyring does, without an error yet', async () => {
        keyring.beginEnrollment.mockRejectedValueOnce(
            refusal({
                password: ['Enter your password to add this sign-in method.'],
            }),
        );
        await render();

        await choose(button('Add'), 'Authenticator app');

        expect(keyring.beginEnrollment).toHaveBeenCalledWith('totp', {});
        expect(dialog()?.textContent).toContain('Enter your password');
        expect(dialog()?.textContent).not.toContain(
            'Enter your password to add this sign-in method.',
        );
        expect(toast.error).not.toHaveBeenCalled();
    });
});

describe('frozen sign-in methods', () => {
    test('marks the methods the freeze holds', async () => {
        await render({
            authenticators: [
                { ...totp, frozen: true },
                { ...totp, id: 'app-2', name: 'New phone', frozen: false },
            ],
            frozen: freeze,
            hasSecondFactor: true,
        });

        const rows = [...document.querySelectorAll('li')];
        const held = rows.find((row) =>
            row.textContent?.includes('Work phone'),
        );
        const free = rows.find((row) => row.textContent?.includes('New phone'));

        expect(held?.textContent).toContain('on hold until');
        expect(
            held?.querySelector('time[datetime="2026-12-04T14:32:45+00:00"]'),
        ).not.toBeNull();
        expect(free?.textContent).not.toContain('on hold');
    });

    test('says why a removal was refused, and makes it with a passkey', async () => {
        keyring.json
            .mockRejectedValueOnce(
                refusal(
                    { authenticator: [freeze.message] },
                    { frozen: { ...freeze, skip: ['passkey'] } },
                ),
            )
            .mockResolvedValueOnce({ options: { challenge: 'abc' } })
            .mockResolvedValueOnce({ message: 'Authenticator removed.' });
        keyring.getCredential.mockResolvedValueOnce({ id: 'cred' });
        await render({
            authenticators: [{ ...totp, frozen: true }],
            frozen: freeze,
            hasSecondFactor: true,
        });

        await choose(button('Manage'), 'Remove');

        expect(keyring.json).toHaveBeenCalledWith(
            'DELETE',
            '/user/authenticators/app-1',
            { sign_out_others: false },
        );
        expect(dialog()?.textContent).toContain('This change is on hold');
        expect(dialog()?.textContent).toContain(freeze.message);
        expect(dialog()?.querySelector('time')?.getAttribute('datetime')).toBe(
            freeze.until,
        );
        expect(toast.error).not.toHaveBeenCalled();

        await click(button('Use a passkey', dialog()!));

        expect(keyring.json).toHaveBeenNthCalledWith(
            2,
            'POST',
            '/user/authenticators/passkey/proof-options',
            { action: 'remove', target: 'app-1' },
        );
        expect(keyring.getCredential).toHaveBeenCalledWith({
            challenge: 'abc',
        });
        expect(keyring.json).toHaveBeenNthCalledWith(
            3,
            'DELETE',
            '/user/authenticators/app-1',
            {
                sign_out_others: false,
                proof: { factor: 'passkey', credential: { id: 'cred' } },
            },
        );
        expect(toast.success).toHaveBeenCalledWith('Authenticator removed.');
        expect(router.reload).toHaveBeenCalled();
        expect(dialog()).toBeNull();
    });

    test('takes an authenticator app code where the app allows one, and shows what was wrong with it', async () => {
        keyring.json
            .mockRejectedValueOnce(
                refusal(
                    { authenticator: [freeze.message] },
                    { frozen: { ...freeze, skip: ['totp'] } },
                ),
            )
            .mockRejectedValueOnce(
                refusal({ proof: ['That code didn’t work.'] }),
            );
        await render({
            authenticators: [{ ...totp, frozen: true }],
            frozen: freeze,
            hasSecondFactor: true,
        });

        await choose(button('Manage'), 'Rename');
        const name = document.querySelector('li input') as HTMLInputElement;
        await type(name, 'Old phone');
        await submit(name.form!);

        expect(keyring.json).toHaveBeenCalledWith(
            'PATCH',
            '/user/authenticators/app-1',
            { name: 'Old phone' },
        );
        expect(dialog()?.textContent).toContain('This change is on hold');

        const code = document.getElementById(
            'frozen-proof-code',
        ) as HTMLInputElement;
        await type(code, '123456');
        await submit(code.form!);

        expect(keyring.json).toHaveBeenLastCalledWith(
            'PATCH',
            '/user/authenticators/app-1',
            { name: 'Old phone', proof: { factor: 'totp', code: '123456' } },
        );
        expect(dialog()?.textContent).toContain('That code didn’t work.');
        expect(toast.error).not.toHaveBeenCalled();
    });

    test('only explains when nothing can make the change now', async () => {
        keyring.beginEnrollment.mockRejectedValueOnce(
            refusal(
                { authenticator: [freeze.message] },
                { frozen: { ...freeze, skip: [] } },
            ),
        );
        await render({
            authenticators: [
                {
                    ...totp,
                    factor: 'recovery',
                    id: 'codes',
                    name: 'Recovery codes',
                    remaining: 8,
                    frozen: true,
                },
            ],
            frozen: freeze,
            hasSecondFactor: true,
        });

        await choose(button('Manage'), 'Make new codes');

        expect(keyring.beginEnrollment).toHaveBeenCalledWith('recovery', {});
        expect(dialog()?.textContent).toContain(freeze.message);
        expect(dialog()?.textContent).not.toContain('Use a');
        expect(dialog()?.querySelector('form')).toBeNull();

        await click(button('OK', dialog()!));

        expect(dialog()).toBeNull();
    });

    test('begins new recovery codes again with a proof when saving them is refused', async () => {
        keyring.beginEnrollment.mockResolvedValue({
            factor: 'recovery',
            enrollment: { codes: ['aaaa-bbbb'] },
        });
        keyring.confirmEnrollment.mockRejectedValueOnce(
            refusal(
                { authenticator: [freeze.message] },
                { frozen: { ...freeze, skip: ['passkey'] } },
            ),
        );
        keyring.json.mockResolvedValueOnce({ options: { challenge: 'abc' } });
        keyring.getCredential.mockResolvedValueOnce({ id: 'cred' });
        await render({
            authenticators: [
                {
                    ...totp,
                    factor: 'recovery',
                    id: 'codes',
                    name: 'Recovery codes',
                    remaining: 8,
                },
            ],
            hasSecondFactor: true,
        });

        await choose(button('Manage'), 'Make new codes');
        await click(button('I’ve saved these', dialog()!));

        expect(dialog()?.textContent).toContain('This change is on hold');
        expect(dialog()?.textContent).not.toContain('aaaa-bbbb');

        await click(button('Use a passkey', dialog()!));

        expect(keyring.json).toHaveBeenCalledWith(
            'POST',
            '/user/authenticators/passkey/proof-options',
            { action: 'replace', target: 'recovery' },
        );
        expect(keyring.beginEnrollment).toHaveBeenLastCalledWith('recovery', {
            proof: { factor: 'passkey', credential: { id: 'cred' } },
        });
        expect(dialog()?.textContent).toContain('Save your recovery codes');
    });
});

describe('an enrollment with no recovery codes', () => {
    test('carries on to a continue on this site', async () => {
        keyring.enroll.mockResolvedValueOnce({
            message: '',
            recoveryCodes: null,
            continue: '/billing?x=1',
        });
        await render();

        await choose(button('Add'), 'Passkey');

        expect(router.visit).toHaveBeenCalledWith(
            `${window.location.origin}/billing?x=1`,
        );
        expect(router.reload).not.toHaveBeenCalled();
    });

    test('never follows a continue to another site, and reloads instead', async () => {
        const offSite = [
            'https://evil.example/x',
            '//evil.example',
            'javascript:alert(1)',
        ];
        await render();

        for (const value of offSite) {
            keyring.enroll.mockResolvedValueOnce({
                message: '',
                recoveryCodes: null,
                continue: value,
            });

            await choose(button('Add'), 'Passkey');
        }

        expect(keyring.enroll).toHaveBeenCalledTimes(offSite.length);
        expect(router.visit).not.toHaveBeenCalled();
        expect(router.reload).toHaveBeenCalledTimes(offSite.length);
    });
});
