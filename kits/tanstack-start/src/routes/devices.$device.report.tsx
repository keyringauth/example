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
    device: string;
    /** Where the button posts: the link's path on Laravel, without its signature. */
    url: string;
    expires: string;
    signature: string;
};

/**
 * The "this wasn't me" link from a new sign-in email. Nothing happens until
 * the button is pressed, which posts the link's signature in the body, the
 * only place Keyring reads it from. `device-reported` names the login
 * page, which navigate follows.
 */
export const Route = createFileRoute('/devices/$device/report')({
    ...emailedLink,
    loader: async ({ location }) =>
        pageProps<Props>(
            await follow(
                await laravelGet(location.pathname + location.searchStr),
                location.href,
            ),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Secure your account', match.context) }],
    }),
    component: DeviceReport,
});

function DeviceReport() {
    const { device, url, expires, signature } = Route.useLoaderData();
    const form = useForm({}, { navigate: useKeyringNavigate() });

    return (
        <AuthLayout
            title="Wasn’t you?"
            description="Someone signed in to your account from a new device."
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
                    This signs out {device} and every “remember me” sign-in.
                    Change your password afterwards if you think someone knows
                    it.
                </p>

                <Button
                    type="submit"
                    variant="destructive"
                    disabled={form.processing}
                    className="w-full"
                >
                    {form.processing && <Spinner />}
                    Sign that device out
                </Button>

                <InputError message={form.error ?? undefined} />
            </form>
        </AuthLayout>
    );
}
