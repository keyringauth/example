import {
    routes,
    useForm,
    usePasskeyLogin,
} from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import { KeyRound } from 'lucide-react';
import InputError from '@keyringjs/ui-react/components/input-error';
import PasswordInput from '@keyringjs/ui-react/components/password-input';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import TextDivider from '@keyringjs/ui-react/components/text-divider';
import { Button } from '@keyringjs/ui-react/button';
import { Checkbox } from '@keyringjs/ui-react/checkbox';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import TextLink from '@keyringjs/ui-react/components/text-link';
import { follow, useKeyringNavigate } from '@/keyring/navigate';
import { useNotice } from '@/keyring/notices';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { laravelGet, pageProps } from '@/lib/laravel';
import { title } from '@/lib/title';

type Props = {
    /** Keyring's message for whatever sent the visitor here, if flashed. */
    status?: string | null;
    canResetPassword: boolean;
    canRegister: boolean;
};

export const Route = createFileRoute('/_guest/login')({
    loader: async ({ location }) =>
        pageProps<Props>(
            await follow(await laravelGet(routes.login), location.href),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Log in', match.context) }],
    }),
    component: Login,
});

function Login() {
    const { status, canResetPassword, canRegister } = Route.useLoaderData();
    const navigate = useKeyringNavigate();
    // "Check your email" after registering, "you've been signed out", or
    // why a sign in ran out: carried here from the answer that said so.
    const notice = useNotice();
    const form = useForm(
        { email: '', password: '', remember: false },
        { navigate },
    );

    // Passkeys show up in the email field's autofill, or behind the button.
    const passkey = usePasskeyLogin({
        autofill: true,
        remember: () => form.data.remember,
        navigate,
    });

    const message = notice && !notice.error ? notice.message : status;

    return (
        <AuthLayout
            title="Log in to your account"
            description="Enter your email and password below to log in"
        >
            {message && (
                <StatusMessage className="mb-6">{message}</StatusMessage>
            )}

            <form
                method="post"
                className="flex flex-col gap-6"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post(routes.login, {
                        onFinish: () => form.reset('password'),
                    });
                }}
            >
                <div className="grid gap-5">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email address</Label>
                        <Input
                            id="email"
                            type="email"
                            name="email"
                            required
                            autoFocus
                            tabIndex={1}
                            autoComplete="username webauthn"
                            placeholder="email@example.com"
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />
                        <InputError
                            message={
                                form.errors.email ??
                                (notice?.error ? notice.message : undefined)
                            }
                        />
                    </div>

                    <div className="grid gap-2">
                        <div className="flex items-center">
                            <Label htmlFor="password">Password</Label>
                            {canResetPassword && (
                                <TextLink
                                    href="/forgot-password"
                                    className="ml-auto text-[13px]"
                                    tabIndex={5}
                                >
                                    Forgot your password?
                                </TextLink>
                            )}
                        </div>
                        <PasswordInput
                            id="password"
                            name="password"
                            required
                            tabIndex={2}
                            autoComplete="current-password"
                            placeholder="Password"
                            value={form.data.password}
                            onChange={(event) =>
                                form.setData('password', event.target.value)
                            }
                        />
                        <InputError message={form.errors.password} />
                    </div>

                    <div className="flex items-center gap-2.5">
                        <Checkbox
                            id="remember"
                            name="remember"
                            tabIndex={3}
                            checked={form.data.remember}
                            onCheckedChange={(checked) =>
                                form.setData('remember', checked === true)
                            }
                        />
                        <Label htmlFor="remember">Remember me</Label>
                    </div>

                    <Button
                        type="submit"
                        className="mt-1 w-full"
                        tabIndex={4}
                        disabled={form.processing}
                        data-test="login-button"
                    >
                        {form.processing && <Spinner />}
                        Log in
                    </Button>

                    <InputError message={form.error ?? undefined} />
                </div>

                {passkey.supported && (
                    <div className="grid gap-4">
                        <TextDivider>or</TextDivider>
                        <Button
                            type="button"
                            variant="outline"
                            className="w-full"
                            disabled={passkey.processing}
                            onClick={passkey.signIn}
                        >
                            {passkey.processing ? <Spinner /> : <KeyRound />}
                            Sign in with a passkey
                        </Button>
                        <InputError message={passkey.error ?? undefined} />
                    </div>
                )}

                {canRegister && (
                    <div className="text-center text-sm text-muted-foreground">
                        Don't have an account?{' '}
                        <TextLink href="/register" tabIndex={5}>
                            Sign up
                        </TextLink>
                    </div>
                )}
            </form>
        </AuthLayout>
    );
}
