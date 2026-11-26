import { usePasskeyLogin } from '@keyringjs/keyring/react';
import { Form, Head } from '@inertiajs/react';
import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import InputError from '@keyringjs/ui-react/components/input-error';
import PasswordInput from '@keyringjs/ui-react/components/password-input';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import TextDivider from '@keyringjs/ui-react/components/text-divider';
import TextLink from '@keyringjs/ui-react/components/text-link';
import DemoLogin from '@/demo/login'; // @monorepo-only
import { Button } from '@keyringjs/ui-react/button';
import { Checkbox } from '@keyringjs/ui-react/checkbox';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    /**
     * Keyring's message for whatever sent the visitor here, already
     * translated: "check your email" after registering, "sign in to finish
     * verifying" after following the emailed link, "you've been signed out"
     * and so on.
     */
    status?: string | null;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({
    status,
    canResetPassword,
    canRegister,
}: Props) {
    const [remember, setRemember] = useState(false);

    // Passkeys show up in the email field's autofill, or behind the button.
    const passkey = usePasskeyLogin({
        autofill: true,
        remember: () => remember,
    });

    return (
        <>
            <Head title="Log in" />

            {status && <StatusMessage className="mb-6">{status}</StatusMessage>}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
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
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <div className="flex items-center">
                                    <Label htmlFor="password">Password</Label>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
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
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center gap-2.5">
                                <Checkbox
                                    id="remember"
                                    name="remember"
                                    tabIndex={3}
                                    checked={remember}
                                    onCheckedChange={(checked) =>
                                        setRemember(checked === true)
                                    }
                                />
                                <Label htmlFor="remember">Remember me</Label>
                            </div>

                            <Button
                                type="submit"
                                className="mt-1 w-full"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Log in
                            </Button>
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
                                    {passkey.processing ? (
                                        <Spinner />
                                    ) : (
                                        <KeyRound />
                                    )}
                                    Sign in with a passkey
                                </Button>
                                <InputError
                                    message={passkey.error ?? undefined}
                                />
                            </div>
                        )}

                        {canRegister && (
                            <div className="text-center text-sm text-muted-foreground">
                                Don't have an account?{' '}
                                <TextLink href={register()} tabIndex={5}>
                                    Sign up
                                </TextLink>
                            </div>
                        )}
                    </>
                )}
            </Form>
            {/* @monorepo-only:start */}
            <DemoLogin />
            {/* @monorepo-only:end */}
        </>
    );
}

Login.layout = {
    title: 'Log in to your account',
    description: 'Enter your email and password below to log in',
};
