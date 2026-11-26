import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import { Button } from '@keyringjs/ui-react/button';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { emailedLink } from '@/keyring/emailed-link';
import { follow, useKeyringNavigate } from '@/keyring/navigate';
import { useSignOut } from '@/keyring/sign-out';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { laravelGet, pageProps } from '@/lib/laravel';
import { title } from '@/lib/title';

type Props = {
    /** The address being verified. */
    email: string;
    /** Where the button posts: the link's path on Laravel, without its signature. */
    url: string;
    expires: string;
    signature: string;
};

/**
 * The link in a verification email. Loading it checks the signature (a bad
 * or expired one is a 403). Signed out, Laravel answers a 401
 * `sign-in-to-verify`, which goes to the login page with its message, and
 * signing in from this browser is what verifies the address. Signed in, the
 * button verifies it, by posting the signature in the body, so a mail
 * scanner that fetches the link changes nothing.
 */
export const Route = createFileRoute('/email/verify/$id/$hash')({
    ...emailedLink,
    loader: async ({ location }) =>
        pageProps<Props>(
            await follow(
                await laravelGet(location.pathname + location.searchStr),
                location.href,
            ),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Verify your email address', match.context) }],
    }),
    component: EmailVerification,
});

function EmailVerification() {
    const { email, url, expires, signature } = Route.useLoaderData();
    const form = useForm({}, { navigate: useKeyringNavigate() });
    const { signOut, error: signOutError } = useSignOut();

    return (
        <AuthLayout
            title="Verify your email address"
            description="One more step to finish setting up your account."
        >
            <form
                method="post"
                className="grid gap-6 text-center"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post(url, {
                        transform: () => ({ expires, signature }),
                    });
                }}
            >
                <p className="text-sm text-muted-foreground">
                    Press the button to confirm that{' '}
                    <span className="font-medium text-foreground">{email}</span>{' '}
                    is your email address.
                </p>

                <Button
                    type="submit"
                    disabled={form.processing}
                    className="w-full"
                >
                    {form.processing && <Spinner />}
                    Verify email address
                </Button>

                <InputError message={form.error ?? undefined} />

                <button
                    type="button"
                    className="mx-auto block text-sm text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                    onClick={() => void signOut()}
                >
                    Not you? Log out
                </button>

                <InputError message={signOutError ?? undefined} />
            </form>
        </AuthLayout>
    );
}
