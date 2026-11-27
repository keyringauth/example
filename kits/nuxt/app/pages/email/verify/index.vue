<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { ref } from 'vue';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import StatusMessage from '@keyringjs/ui-vue/components/StatusMessage.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta } from '#imports';
import { useKeyringNavigate } from '~/keyring/navigate';
import { useSignOut } from '~/keyring/sign-out';
import { loadPage, usePageProps, usePageTitle } from '~/lib/page';

/**
 * For someone who is signed in before verifying their address. With this
 * app's registration nobody is (a new user can only sign in once they've
 * followed the emailed link), so this page is only reached with the
 * keyring.registration.reveal_taken option on.
 */
definePageMeta({ middleware: [loadPage('/email/verify')] });

usePageTitle('Email verification');

const props = usePageProps<{ status?: string | null }>();
const status = ref(props.value.status ?? null);
const form = useForm({}, { navigate: useKeyringNavigate() });
const { signOut, error: signOutError } = useSignOut();

function submit(): void {
    void form.post('/email/verification-notification', {
        onSuccess: (answer) => {
            status.value = answer.data.message ?? null;
        },
    });
}
</script>

<template>
    <AuthLayout
        title="Email verification"
        description="Please verify your email address by clicking on the link we just emailed to you."
    >
        <StatusMessage v-if="status" class="mb-6">{{ status }}</StatusMessage>

        <form
            method="post"
            class="space-y-6 text-center"
            @submit.prevent="submit"
        >
            <Button
                :disabled="form.processing"
                variant="outline"
                class="w-full"
            >
                <Spinner v-if="form.processing" />
                Resend verification email
            </Button>

            <button
                type="button"
                class="mx-auto block text-sm text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                @click="signOut()"
            >
                Log out
            </button>

            <InputError :message="signOutError" />
        </form>
    </AuthLayout>
</template>
