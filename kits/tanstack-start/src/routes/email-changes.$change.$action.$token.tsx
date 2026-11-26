import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import { Button } from '@keyringjs/ui-react/button';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { emailedLink } from '@/keyring/emailed-link';
import { follow, useKeyringNavigate } from '@/keyring/navigate';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { laravelGet, pageProps } from '@/lib/laravel';
import { title } from '@/lib/title';

type Props = {
    action: 'confirm' | 'revert';
    /** Where the button posts: the link's path on Laravel, without its token. */
    url: string;
    token: string;
};

/**
 * The links an email change sends, to confirm it or undo it. Nothing
 * changes until the button is pressed, so mail scanners that open links
 * can't confirm or revert anything, and the button posts the token in the
 * body, not in a URL a second time.
 */
export const Route = createFileRoute('/email-changes/$change/$action/$token')({
    ...emailedLink,
    loader: async ({ location }) =>
        pageProps<Props>(
            await follow(
                await laravelGet(location.pathname + location.searchStr),
                location.href,
            ),
        ),
    head: ({ match, params }) => ({
        meta: [
            {
                title: title(
                    params.action === 'confirm'
                        ? 'Confirm email change'
                        : 'Undo email change',
                    match.context,
                ),
            },
        ],
    }),
    component: EmailChange,
});

function EmailChange() {
    const { action, url, token } = Route.useLoaderData();
    const form = useForm({}, { navigate: useKeyringNavigate() });
    const confirming = action === 'confirm';

    return (
        <AuthLayout
            title="Email address change"
            description="Someone asked to change the email address on your account."
        >
            <form
                method="post"
                className="grid gap-6 text-center"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post(url, { transform: () => ({ token }) });
                }}
            >
                <p className="text-sm text-muted-foreground">
                    {confirming
                        ? 'Press the button to confirm this email address change.'
                        : 'Didn’t ask for this? Undo it to put your old address back. Every session will be signed out, and sign-in methods added shortly before the change or since will be removed.'}
                </p>

                <Button
                    type="submit"
                    variant={confirming ? 'default' : 'destructive'}
                    disabled={form.processing}
                    className="w-full"
                >
                    {form.processing && <Spinner />}
                    {confirming
                        ? 'Confirm the change'
                        : 'This wasn’t me, undo it'}
                </Button>

                <InputError message={form.error ?? undefined} />
            </form>
        </AuthLayout>
    );
}
