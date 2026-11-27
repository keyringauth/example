import { useForm } from '@keyringjs/keyring/react-headless';
import { useRouter } from '@tanstack/react-router';
import InputError from '@keyringjs/ui-react/components/input-error';
import { Button } from '@keyringjs/ui-react/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@keyringjs/ui-react/dialog';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-react/inset-card';
import { useKeyringNavigate } from '@/keyring/navigate';
import { clearAlerts } from '@/keyring/notices';

/**
 * The Inertia app's delete-user. DELETE /settings/profile needs a
 * verification from the last 15 minutes: without one, Laravel's 423 goes to
 * /confirm and back to this page. Once it worked (a 204), the session is
 * over, so this goes to the front page and forgets what it kept.
 */
export default function DeleteUser() {
    const router = useRouter();
    const form = useForm({}, { navigate: useKeyringNavigate() });

    return (
        <InsetCard aria-labelledby="delete-account">
            <InsetCardHeader>
                <div>
                    <InsetCardTitle id="delete-account">
                        Delete account
                    </InsetCardTitle>
                    <InsetCardDescription>
                        Delete your account and all of its resources
                    </InsetCardDescription>
                </div>
            </InsetCardHeader>
            <InsetCardBody className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                    Please proceed with caution, this cannot be undone.
                </p>

                <Dialog>
                    <DialogTrigger asChild>
                        <Button
                            variant="outline"
                            className="shrink-0 self-start text-destructive-foreground sm:self-auto"
                            data-test="delete-user-button"
                        >
                            Delete account
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogTitle>
                            Are you sure you want to delete your account?
                        </DialogTitle>
                        <DialogDescription>
                            Once your account is deleted, all of its resources
                            and data will also be permanently deleted. If it's
                            been a while since you signed in, we'll ask you to
                            confirm it's you first.
                        </DialogDescription>

                        <form
                            method="post"
                            className="space-y-6"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void form.delete('/settings/profile', {
                                    onSuccess: async () => {
                                        clearAlerts();
                                        await router.navigate({ to: '/' });
                                        await router.invalidate();
                                    },
                                });
                            }}
                        >
                            {/* Why it didn't, when it goes nowhere: a 429,
                                a 419, no answer at all. */}
                            <InputError message={form.error ?? undefined} />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button
                                        variant="outline"
                                        onClick={() => form.clearErrors()}
                                    >
                                        Cancel
                                    </Button>
                                </DialogClose>

                                <Button
                                    variant="destructive"
                                    disabled={form.processing}
                                    asChild
                                >
                                    <button
                                        type="submit"
                                        data-test="confirm-delete-user-button"
                                    >
                                        Delete account
                                    </button>
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </InsetCardBody>
        </InsetCard>
    );
}
