import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import PasswordInput from '@keyringjs/ui-react/components/password-input';
import { Button } from '@keyringjs/ui-react/button';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { emailedLink } from '@/keyring/emailed-link';
import { useKeyringNavigate } from '@/keyring/navigate';
import AuthLayout from '@keyringjs/ui-react/layouts/auth-layout';
import { title } from '@/lib/title';

/**
 * The password reset link: /reset-password/{token}?email=..., at Keyring's
 * path. The token is in the path and the address in the query, so there's
 * nothing to load from Laravel before posting them.
 */
export const Route = createFileRoute('/reset-password/$token')({
    ...emailedLink,
    validateSearch: (search: Record<string, unknown>) => ({
        email: typeof search.email === 'string' ? search.email : '',
    }),
    head: ({ match }) => ({
        meta: [{ title: title('Reset password', match.context) }],
    }),
    component: ResetPassword,
});

function ResetPassword() {
    const { token } = Route.useParams();
    const { email } = Route.useSearch();
    const form = useForm(
        { password: '', password_confirmation: '' },
        { navigate: useKeyringNavigate() },
    );

    return (
        <AuthLayout
            title="Reset password"
            description="Please enter your new password below"
        >
            <form
                method="post"
                onSubmit={(event) => {
                    event.preventDefault();
                    void form.post('/reset-password', {
                        transform: (data) => ({ ...data, token, email }),
                        onFinish: () =>
                            form.reset('password', 'password_confirmation'),
                    });
                }}
            >
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            value={email}
                            className="mt-1 block w-full"
                            readOnly
                        />
                        <InputError
                            message={form.errors.email}
                            className="mt-2"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="password">Password</Label>
                        <PasswordInput
                            id="password"
                            name="password"
                            autoComplete="new-password"
                            className="mt-1 block w-full"
                            autoFocus
                            placeholder="Password"
                            value={form.data.password}
                            onChange={(event) =>
                                form.setData('password', event.target.value)
                            }
                        />
                        <InputError message={form.errors.password} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="password_confirmation">
                            Confirm password
                        </Label>
                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            autoComplete="new-password"
                            className="mt-1 block w-full"
                            placeholder="Confirm password"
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
                            className="mt-2"
                        />
                    </div>

                    <Button
                        type="submit"
                        className="mt-4 w-full"
                        disabled={form.processing}
                        data-test="reset-password-button"
                    >
                        {form.processing && <Spinner />}
                        Reset password
                    </Button>

                    <InputError message={form.error ?? undefined} />
                </div>
            </form>
        </AuthLayout>
    );
}
