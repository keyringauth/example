<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { computed } from 'vue';
import { toast } from 'vue-sonner';
import { Form, Link, router, usePage } from '@keyringjs/ui-vue/adapter';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import StatusMessage from '@keyringjs/ui-vue/components/StatusMessage.vue';
import { Input } from '@keyringjs/ui-vue/input';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-vue/inset-card';
import { Label } from '@keyringjs/ui-vue/label';
import { definePageMeta } from '#imports';
import DeleteUser from '~/components/DeleteUser.vue';
import { useKeyringNavigate } from '~/keyring/navigate';
import { useShared } from '~/lib/me';
import { loadPage, usePageProps, usePageTitle } from '~/lib/page';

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
definePageMeta({
    middleware: [loadPage('/settings/profile')],
    breadcrumbs: [{ title: 'Profile settings', href: '/settings/profile' }],
});

usePageTitle('Profile settings');

const props = usePageProps<Props>();
const shared = useShared();
const user = computed(() => shared.value.auth.user!);
// A status from the email address's changes: Keyring's answer to a change,
// a cancelled one or a new verification email, which the Inertia app reads
// from the session.
const page = usePage<{ statusMessage: string | null }>();
const navigate = useKeyringNavigate();
const nameForm = useForm({ name: user.value.name }, { navigate });

function saveName(): void {
    // A toast, as the Inertia app flashes one for it.
    void nameForm.patch('/settings/profile', {
        onSuccess: (answer) => {
            toast.success(answer.data.message ?? 'Profile updated.');
            // The sidebar's name is /api/me's.
            router.reload();
        },
    });
}
</script>

<template>
    <h1 class="sr-only">Profile settings</h1>

    <InsetCard aria-labelledby="profile">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="profile">Profile</InsetCardTitle>
                <InsetCardDescription>Update your name</InsetCardDescription>
            </div>
        </InsetCardHeader>

        <form
            method="post"
            class="space-y-4 rounded-lg bg-card p-4 shadow-inset"
            @submit.prevent="saveName"
        >
            <div class="grid gap-2">
                <Label for="name">Name</Label>
                <Input
                    id="name"
                    v-model="nameForm.name"
                    class="block w-full sm:max-w-sm"
                    name="name"
                    required
                    autocomplete="name"
                    placeholder="Full name"
                />
                <InputError :message="nameForm.errors.name" />
            </div>

            <!-- A failure that's no field's, such as a 429. -->
            <InputError :message="nameForm.error" />

            <Button
                :disabled="nameForm.processing"
                data-test="update-profile-button"
            >
                Save
            </Button>
        </form>
    </InsetCard>

    <InsetCard aria-labelledby="email-address">
        <InsetCardHeader>
            <div>
                <InsetCardTitle id="email-address"
                    >Email address</InsetCardTitle
                >
                <InsetCardDescription>
                    Keyring protects your email: a change has to be confirmed
                    from the new address, and the old one can undo it.
                </InsetCardDescription>
            </div>
        </InsetCardHeader>

        <InsetCardBody class="space-y-4 p-4">
            <p class="text-sm">
                Currently
                <span class="font-medium">{{ user.email }}</span>
            </p>

            <p
                v-if="props.mustVerifyEmail && user.email_verified_at === null"
                class="text-sm text-muted-foreground"
            >
                Your email address is unverified.
                <Link
                    :href="{
                        url: '/email/verification-notification',
                        method: 'post',
                    }"
                    method="post"
                    as="button"
                    class="text-foreground underline underline-offset-4"
                    >Re-send the verification email.</Link
                >
            </p>

            <div
                v-if="props.pendingEmail"
                class="space-y-3 rounded-lg bg-tint p-4 text-sm inset-ring inset-ring-border"
            >
                <p>
                    Changing to
                    <span class="font-medium">{{
                        props.pendingEmail.email
                    }}</span
                    >.
                    {{
                        props.pendingEmail.confirmed
                            ? 'The new address is confirmed.'
                            : 'Waiting for the new address to confirm.'
                    }}
                    {{
                        props.pendingEmail.needsCurrentConfirmation
                            ? 'Your current address needs to confirm too.'
                            : ''
                    }}
                </p>
                <Button
                    variant="outline"
                    size="sm"
                    @click="
                        router.delete('/user/email', { preserveScroll: true })
                    "
                >
                    Cancel the change
                </Button>
            </div>
            <Form
                v-else
                v-slot="{ processing, errors }"
                action="/user/email"
                method="post"
                :options="{ preserveScroll: true }"
                reset-on-success
                class="space-y-4"
            >
                <div class="grid gap-2">
                    <Label for="email">New email address</Label>
                    <Input
                        id="email"
                        class="sm:max-w-sm"
                        type="email"
                        name="email"
                        required
                        autocomplete="email"
                        placeholder="new@example.com"
                    />
                    <InputError :message="errors.email" />
                </div>

                <Button :disabled="processing">Send confirmation</Button>
            </Form>

            <StatusMessage v-if="page.props.statusMessage">{{
                page.props.statusMessage
            }}</StatusMessage>
        </InsetCardBody>
    </InsetCard>

    <DeleteUser />
</template>
