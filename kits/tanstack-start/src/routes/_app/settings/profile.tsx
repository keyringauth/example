import { useForm } from '@keyringjs/keyring/react-headless';
import { createFileRoute, useRouter } from '@tanstack/react-router';
import { toast } from 'sonner';
import InputError from '@keyringjs/ui-react/components/input-error';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { Form, Link, router, usePage } from '@keyringjs/ui-react/adapter';
import { Button } from '@keyringjs/ui-react/button';
import { Input } from '@keyringjs/ui-react/input';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-react/inset-card';
import { Label } from '@keyringjs/ui-react/label';
import DeleteUser from '@/components/delete-user';
import { follow, useKeyringNavigate } from '@/keyring/navigate';
import { laravelGet, pageProps } from '@/lib/laravel';
import { useShared } from '@/lib/shared';
import { title } from '@/lib/title';

/** GET /settings/profile's props (docs/headless-api.md). */
type Props = {
    mustVerifyEmail: boolean;
    pendingEmail: {
        email: string;
        confirmed: boolean;
        needsCurrentConfirmation: boolean;
        expiresAt: string;
    } | null;
};

/** Settings → Profile, the Inertia app's page. */
export const Route = createFileRoute('/_app/settings/profile')({
    loader: async ({ context, location }) =>
        pageProps<Props>(
            await follow(
                await laravelGet('/settings/profile'),
                location.href,
                context.me.shared.auth.user?.id,
            ),
        ),
    head: ({ match }) => ({
        meta: [{ title: title('Profile settings', match.context) }],
    }),
    staticData: {
        breadcrumbs: [{ title: 'Profile settings', href: '/settings/profile' }],
    },
    component: Profile,
});

function Profile() {
    const { mustVerifyEmail, pendingEmail } = Route.useLoaderData();
    const { auth } = useShared();
    const user = auth.user!;
    // A status from the email address's changes: Keyring's answer to a
    // change, a cancelled one or a new verification email, which the
    // Inertia app reads from the session.
    const { statusMessage } = usePage<{ statusMessage: string | null }>().props;
    const routerInstance = useRouter();
    const navigate = useKeyringNavigate();
    const nameForm = useForm({ name: user.name }, { navigate });

    return (
        <>
            <h1 className="sr-only">Profile settings</h1>

            <InsetCard aria-labelledby="profile">
                <InsetCardHeader>
                    <div>
                        <InsetCardTitle id="profile">Profile</InsetCardTitle>
                        <InsetCardDescription>
                            Update your name
                        </InsetCardDescription>
                    </div>
                </InsetCardHeader>

                <form
                    method="post"
                    className="space-y-4 rounded-lg bg-card p-4 shadow-inset"
                    onSubmit={(event) => {
                        event.preventDefault();
                        // A toast, as the Inertia app flashes one for it.
                        void nameForm.patch('/settings/profile', {
                            onSuccess: async (answer) => {
                                toast.success(
                                    answer.data.message ?? 'Profile updated.',
                                );
                                // The sidebar's name is /api/me's.
                                await routerInstance.invalidate();
                            },
                        });
                    }}
                >
                    <div className="grid gap-2">
                        <Label htmlFor="name">Name</Label>
                        <Input
                            id="name"
                            className="block w-full sm:max-w-sm"
                            value={nameForm.data.name}
                            onChange={(event) =>
                                nameForm.setData('name', event.target.value)
                            }
                            name="name"
                            required
                            autoComplete="name"
                            placeholder="Full name"
                        />
                        <InputError message={nameForm.errors.name} />
                    </div>

                    {/* A failure that's no field's, such as a 429. */}
                    <InputError message={nameForm.error ?? undefined} />

                    <Button
                        disabled={nameForm.processing}
                        data-test="update-profile-button"
                    >
                        Save
                    </Button>
                </form>
            </InsetCard>

            <InsetCard aria-labelledby="email-address">
                <InsetCardHeader>
                    <div>
                        <InsetCardTitle id="email-address">
                            Email address
                        </InsetCardTitle>
                        <InsetCardDescription>
                            Keyring protects your email: a change has to be
                            confirmed from the new address, and the old one can
                            undo it.
                        </InsetCardDescription>
                    </div>
                </InsetCardHeader>

                <InsetCardBody className="space-y-4 p-4">
                    <p className="text-sm">
                        Currently{' '}
                        <span className="font-medium">{user.email}</span>
                    </p>

                    {mustVerifyEmail && user.email_verified_at === null && (
                        <p className="text-sm text-muted-foreground">
                            Your email address is unverified.{' '}
                            <Link
                                href={{
                                    url: '/email/verification-notification',
                                    method: 'post',
                                }}
                                method="post"
                                as="button"
                                className="text-foreground underline underline-offset-4"
                            >
                                Re-send the verification email.
                            </Link>
                        </p>
                    )}

                    {pendingEmail ? (
                        <div className="space-y-3 rounded-lg bg-tint p-4 text-sm inset-ring inset-ring-border">
                            <p>
                                Changing to{' '}
                                <span className="font-medium">
                                    {pendingEmail.email}
                                </span>
                                .{' '}
                                {pendingEmail.confirmed
                                    ? 'The new address is confirmed.'
                                    : 'Waiting for the new address to confirm.'}{' '}
                                {pendingEmail.needsCurrentConfirmation &&
                                    'Your current address needs to confirm too.'}
                            </p>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() =>
                                    router.delete('/user/email', {
                                        preserveScroll: true,
                                    })
                                }
                            >
                                Cancel the change
                            </Button>
                        </div>
                    ) : (
                        <Form
                            action="/user/email"
                            method="post"
                            options={{ preserveScroll: true }}
                            resetOnSuccess
                            className="space-y-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="email">
                                            New email address
                                        </Label>
                                        <Input
                                            id="email"
                                            className="sm:max-w-sm"
                                            type="email"
                                            name="email"
                                            required
                                            autoComplete="email"
                                            placeholder="new@example.com"
                                        />
                                        <InputError message={errors.email} />
                                    </div>

                                    <Button disabled={processing}>
                                        Send confirmation
                                    </Button>
                                </>
                            )}
                        </Form>
                    )}

                    {statusMessage && (
                        <StatusMessage>{statusMessage}</StatusMessage>
                    )}
                </InsetCardBody>
            </InsetCard>

            <DeleteUser />
        </>
    );
}
