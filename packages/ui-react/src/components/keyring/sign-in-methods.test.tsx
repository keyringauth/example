// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    test,
    vi,
} from 'vite-plus/test';
import SignInMethods from '@keyringjs/ui-react/components/keyring/sign-in-methods';

const keyring = vi.hoisted(() => ({
    enroll: vi.fn(),
}));

const router = vi.hoisted(() => ({
    visit: vi.fn(),
    reload: vi.fn(),
    delete: vi.fn(),
    flushAll: vi.fn(),
}));

vi.mock('@keyringjs/keyring/react', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    enroll: keyring.enroll,
    supportsWebAuthn: () => true,
}));

vi.mock('@keyringjs/ui-react/adapter', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    router,
}));

(
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
});

afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.clearAllMocks();
});

/** Adds a passkey from the Add menu, which answers with `continue`. */
async function addPasskey(answer: {
    recoveryCodes?: string[] | null;
    continue?: string;
}) {
    const calls = keyring.enroll.mock.calls.length;
    keyring.enroll.mockResolvedValue({ message: '', ...answer });

    await act(async () => {
        root.render(
            <SignInMethods
                authenticators={[]}
                enrollable={['passkey']}
                hasSecondFactor={false}
                otherSessions={0}
                mustChangePassword={false}
            />,
        );
    });

    const add = [...container.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === 'Add',
    )!;

    await act(async () => {
        add.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        );
    });

    const item = [...document.querySelectorAll('[role="menuitem"]')].find(
        (element) => element.textContent?.includes('Passkey'),
    ) as HTMLElement;

    await act(async () => {
        item.click();
    });

    expect(keyring.enroll).toHaveBeenCalledTimes(calls + 1);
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
