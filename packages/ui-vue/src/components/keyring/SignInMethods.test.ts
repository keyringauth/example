// @vitest-environment happy-dom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';
import SignInMethods from '@keyringjs/ui-vue/components/keyring/SignInMethods.vue';

const keyring = vi.hoisted(() => ({
    enroll: vi.fn(),
}));

const router = vi.hoisted(() => ({
    visit: vi.fn(),
    reload: vi.fn(),
    delete: vi.fn(),
    flushAll: vi.fn(),
}));

vi.mock('@keyringjs/keyring/vue', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    enroll: keyring.enroll,
    supportsWebAuthn: () => true,
}));

vi.mock('@keyringjs/ui-vue/adapter', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    router,
}));

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
    vi.clearAllMocks();
});

/** Adds a passkey from the Add menu, which answers with `continue`. */
async function addPasskey(answer: {
    recoveryCodes?: string[] | null;
    continue?: string;
}) {
    wrapper?.unmount();
    keyring.enroll.mockResolvedValue({ message: '', ...answer });

    wrapper = mount(SignInMethods, {
        attachTo: document.body,
        props: {
            authenticators: [],
            enrollable: ['passkey'],
            hasSecondFactor: false,
            otherSessions: 0,
            mustChangePassword: false,
        },
    });
    await flushPromises();

    const add = wrapper
        .findAll('button')
        .find((button) => button.text().trim() === 'Add')!;

    await add.trigger('keydown', { key: 'Enter' });
    await flushPromises();

    const item = [...document.querySelectorAll('[role="menuitem"]')].find(
        (element) => element.textContent?.includes('Passkey'),
    ) as HTMLElement;

    item.click();
    await flushPromises();

    expect(keyring.enroll).toHaveBeenCalledOnce();
    keyring.enroll.mockClear();
}

describe('an enrollment with no recovery codes', () => {
    test('carries on to a continue on this site', async () => {
        await addPasskey({ recoveryCodes: null, continue: '/billing?x=1' });

        expect(router.visit).toHaveBeenCalledWith(
            `${window.location.origin}/billing?x=1`,
        );
        expect(router.reload).not.toHaveBeenCalled();
    });

    test('never follows a continue to another site, and reloads instead', async () => {
        for (const value of [
            'https://evil.example/x',
            '//evil.example',
            'javascript:alert(1)',
        ]) {
            await addPasskey({ recoveryCodes: null, continue: value });
        }

        expect(router.visit).not.toHaveBeenCalled();
        expect(router.reload).toHaveBeenCalledTimes(3);
    });
});
