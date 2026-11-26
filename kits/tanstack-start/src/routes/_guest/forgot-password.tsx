import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute } from '@tanstack/react-router';
import { LoaderCircle } from 'lucide-react';
import { useState } from 'react';
import InputError from '@keyringjs/ui-react/components/input-error';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { Button } from '@keyringjs/ui-react/button';
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import TextLink from '@/components/text-link';
import { useKeyringNavigate } from '@/keyring/navigate';
import AuthLayout from '@/layouts/auth-layout';
import { laravelGet, pageProps } from '@/lib/laravel';
import { title } from '@/lib/title';

export const Route = createFileRoute('/_guest/forgot-password')({
    loader: async () =>
        pageProps<{ status?: string | null }>(
            await laravelGet('/forgot-password'),
        ),
    head: () => ({ meta: [{ title: title('Forgot password') }] }),
    component: ForgotPassword,
});

function ForgotPassword() {
    const props = Route.useLoaderData();
    // "If that address has an account, we've emailed a link": the answer's
    // own message, where Inertia gets it flashed.
    const [status, setStatus] = useState(props.status);
    const form = useForm({ email: '' }, { navigate: useKeyringNavigate() });

    return (
        <AuthLayout
            title="Forgot password"
            description="Enter your email to receive a password reset link"
        >
            {status && <StatusMessage className="mb-6">{status}</StatusMessage>}

            <div className="space-y-6">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        void form.post('/forgot-password', {
                            onSuccess: (answer) =>
                                setStatus(answer.data.message ?? null),
                        });
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor="email">Email address</Label>
                        <Input
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="off"
                            autoFocus
                            placeholder="email@example.com"
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                        />

                        <InputError
                            message={
                                form.errors.email ?? form.error ?? undefined
                            }
                        />
                    </div>

                    <div className="mt-6 flex items-center justify-start">
                        <Button
                            className="w-full"
                            disabled={form.processing}
                            data-test="email-password-reset-link-button"
                        >
                            {form.processing && (
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                            )}
                            Email password reset link
                        </Button>
                    </div>
                </form>

                <div className="space-x-1 border-t pt-5 text-center text-[13px] text-muted-foreground">
                    <span>Or, return to</span>
                    <TextLink to="/login">log in</TextLink>
                </div>
            </div>
        </AuthLayout>
    );
}
