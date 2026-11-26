import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import InputError from '@keyringjs/ui-react/components/input-error';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { Button } from '@keyringjs/ui-react/button';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { follow, useKeyringNavigate } from '@/keyring/navigate';
import { useSignOut } from '@/keyring/sign-out';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { laravelGet, pageProps } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * For someone who is signed in before verifying their address. With this
 * app's registration nobody is (a new user can only sign in once they've
 * followed the emailed link), so this page is only reached with the
 * keyring.registration.reveal_taken option on.
 */
export const Route = createFileRoute('/email/verify/')({
    loader: async ({ location }) =>
        pageProps<{ status?: string | null }>(
            await follow(await laravelGet('/email/verify'), location.href),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Email verification', match.context) }],
    }),
    component: VerifyEmail,
});

function VerifyEmail() {
    const props = Route.useLoaderData();
    const [status, setStatus] = useState(props.status);
    const form = useForm({}, { navigate: useKeyringNavigate() });
    const { signOut, error: signOutError } = useSignOut();

    return (
        <AuthLayout
            title="Email verification"
            description="Please verify your email address by clicking on the link we just emailed to you."
        >
            {status && <StatusMessage className="mb-6">{status}</StatusMessage>}

            <form
                method="post"
                className="space-y-6 text-center"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post('/email/verification-notification', {
                        onSuccess: (answer) =>
                            setStatus(answer.data.message ?? null),
                    });
                }}
            >
                <Button
                    disabled={form.processing}
                    variant="outline"
                    className="w-full"
                >
                    {form.processing && <Spinner />}
                    Resend verification email
                </Button>

                <button
                    type="button"
                    className="mx-auto block text-sm text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                    onClick={() => void signOut()}
                >
                    Log out
                </button>

                <InputError message={signOutError ?? undefined} />
            </form>
        </AuthLayout>
    );
}
