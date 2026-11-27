<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { useRouter } from 'vue-router';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@keyringjs/ui-vue/dialog';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { useKeyringNavigate } from '~/keyring/navigate';
import { clearAlerts } from '~/keyring/notices';

/**
 * The Inertia app's delete-user. DELETE /settings/profile needs a
 * verification from the last 15 minutes: without one, Laravel's 423 goes to
 * /confirm and back to this page. Once it worked (a 204), the session is
 * over, so this goes to the front page, which loads /api/me again as a
 * guest, and forgets what it kept.
 */
const router = useRouter();
const form = useForm({}, { navigate: useKeyringNavigate() });

function submit(): void {
    void form.delete('/settings/profile', {
        onSuccess: async () => {
            clearAlerts();
            await router.push('/');
        },
    });
}
</script>

<template>
    <InsetCard aria-labelledby="delete-account">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="delete-account"
                    >Delete account</InsetCardTitle
                >
                <InsetCardDescription>
                    Delete your account and all of its resources
                </InsetCardDescription>
            </div>
        </InsetCardHeader>
        <InsetCardBody
            class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
            <p class="text-sm text-muted-foreground">
                Please proceed with caution, this cannot be undone.
            </p>

            <Dialog>
                <DialogTrigger as-child>
                    <Button
                        variant="outline"
                        class="shrink-0 self-start text-destructive-foreground sm:self-auto"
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
                        Once your account is deleted, all of its resources and
                        data will also be permanently deleted. If it's been a
                        while since you signed in, we'll ask you to confirm it's
                        you first.
                    </DialogDescription>

                    <form
                        method="post"
                        class="space-y-6"
                        @submit.prevent="submit"
                    >
                        <!-- Why it didn't, when it goes nowhere: a 429, a 419,
                             no answer at all. -->
                        <InputError :message="form.error" />

                        <DialogFooter class="gap-2">
                            <DialogClose as-child>
                                <Button
                                    variant="outline"
                                    @click="form.clearErrors()"
                                >
                                    Cancel
                                </Button>
                            </DialogClose>

                            <Button
                                variant="destructive"
                                :disabled="form.processing"
                                as-child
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
</template>
