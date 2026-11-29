import { Form, Head } from '@inertiajs/react';
import InputError from '@keyringjs/ui-react/components/input-error';
import PasswordInput from '@keyringjs/ui-react/components/password-input';
import TextLink from '@keyringjs/ui-react/components/text-link';
import { Button } from '@keyringjs/ui-react/button';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';

/**
 * Registering doesn't sign anyone in, and answers the same whether or not
 * the address already has an account: Keyring sends the visitor to the login
 * page with "check your email", and they sign in once they've followed the
 * link it sent.
 */
export default function Register() {
    return (
        <>
            <Head title="Register" />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-6">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Name</Label>
                                <Input
                                    id="name"
                                    type="text"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="name"
                                    name="name"
                                    placeholder="Full name"
                                />
                                <InputError
                                    message={errors.name}
                                    className="mt-2"
                                />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Email address</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    tabIndex={2}
                                    autoComplete="email"
                                    name="email"
                                    placeholder="email@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password">Password</Label>
                                <PasswordInput
                                    id="password"
                                    required
                                    tabIndex={3}
                                    autoComplete="new-password"
                                    name="password"
                                    placeholder="Password"
                                    passwordrules="minlength: 15;"
                                />
                                <p className="text-xs text-muted-foreground">
                                    At least 15 characters. A few words you'll
                                    remember work well.
                                </p>
                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    Confirm password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    required
                                    tabIndex={4}
                                    autoComplete="new-password"
                                    name="password_confirmation"
                                    placeholder="Confirm password"
                                    passwordrules="minlength: 15;"
                                />
                                <InputError
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <Button
                                type="submit"
                                className="mt-2 w-full"
                                tabIndex={5}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Create account
                            </Button>

                            <p className="text-center text-xs text-muted-foreground">
                                We'll email you a link to verify your address.
                                You can sign in once you've followed it.
                            </p>
                        </div>

                        <div className="text-center text-sm text-muted-foreground">
                            Already have an account?{' '}
                            <TextLink href={login()} tabIndex={6}>
                                Log in
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Create an account',
    description: 'Enter your details below to create your account',
};
