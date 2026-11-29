import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import PasswordInput from '@keyringjs/ui-react/components/password-input';
import { Button } from '@keyringjs/ui-react/button';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import TextLink from '@keyringjs/ui-react/components/text-link';
import { useKeyringNavigate } from '@/keyring/navigate';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { title } from '@/lib/title';

export const Route = createFileRoute('/_guest/register')({
    head: ({ match }) => ({
        meta: [{ title: title('Register', match.context) }],
    }),
    component: Register,
});

/**
 * Registering doesn't sign anyone in, and answers the same whether or not
 * the address already has an account: Keyring's answer names the login
 * page, with "check your email", and they sign in once they've followed the
 * link it sent.
 */
function Register() {
    const form = useForm(
        { name: '', email: '', password: '', password_confirmation: '' },
        { navigate: useKeyringNavigate() },
    );

    return (
        <AuthLayout
            title="Create an account"
            description="Enter your details below to create your account"
        >
            <form
                method="post"
                className="flex flex-col gap-6"
                inert={form.processing}
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post('/register', {
                        onFinish: () =>
                            form.reset('password', 'password_confirmation'),
                    });
                }}
            >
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
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                        />
                        <InputError
                            message={form.errors.name}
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
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />
                        <InputError message={form.errors.email} />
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
                            value={form.data.password}
                            onChange={(event) =>
                                form.setData('password', event.target.value)
                            }
                        />
                        <p className="text-xs text-muted-foreground">
                            At least 15 characters. A few words you'll remember
                            work well.
                        </p>
                        <InputError message={form.errors.password} />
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
                            value={form.data.password_confirmation}
                            onChange={(event) =>
                                form.setData(
                                    'password_confirmation',
                                    event.target.value,
                                )
                            }
                        />
                        <InputError
                            message={form.errors.password_confirmation}
                        />
                    </div>

                    <Button
                        type="submit"
                        className="mt-2 w-full"
                        tabIndex={5}
                        data-test="register-user-button"
                    >
                        {form.processing && <Spinner />}
                        Create account
                    </Button>

                    <InputError message={form.error ?? undefined} />

                    <p className="text-center text-xs text-muted-foreground">
                        We'll email you a link to verify your address. You can
                        sign in once you've followed it.
                    </p>
                </div>

                <div className="text-center text-sm text-muted-foreground">
                    Already have an account?{' '}
                    <TextLink href="/login" tabIndex={6}>
                        Log in
                    </TextLink>
                </div>
            </form>
        </AuthLayout>
    );
}
