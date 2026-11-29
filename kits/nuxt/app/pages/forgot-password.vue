<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { LoaderCircle } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import StatusMessage from '@keyringjs/ui-vue/components/StatusMessage.vue';
import TextLink from '@keyringjs/ui-vue/components/TextLink.vue';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { definePageMeta } from '#imports';
import { useKeyringNavigate } from '~/keyring/navigate';
import { useNotice } from '~/keyring/notices';
import { loadPage, usePageProps, usePageTitle } from '~/lib/page';

definePageMeta({
    middleware: ['guest', loadPage('/forgot-password')],
});

usePageTitle('Forgot password');

const props = usePageProps<{ status?: string | null }>();
// "If that address has an account, we've emailed a link": the answer's own
// message, where Inertia gets it flashed.
const status = ref(props.value.status ?? null);
// "Your email change was undone": email-change-reverted sends the user here
// to choose a new password.
const notice = useNotice();
const message = computed(() => status.value ?? notice.value?.message);
const form = useForm({ email: '' }, { navigate: useKeyringNavigate() });

function submit(): void {
    void form.post('/forgot-password', {
        onSuccess: (answer) => {
            status.value = answer.data.message ?? null;
        },
    });
}
</script>

<template>
    <AuthLayout
        title="Forgot password"
        description="Enter your email to receive a password reset link"
    >
        <StatusMessage v-if="message" class="mb-6">{{ message }}</StatusMessage>

        <div class="space-y-6">
            <form method="post" @submit.prevent="submit">
                <div class="grid gap-2">
                    <Label for="email">Email address</Label>
                    <Input
                        id="email"
                        v-model="form.email"
                        type="email"
                        name="email"
                        autocomplete="off"
                        autofocus
                        placeholder="email@example.com"
                    />

                    <InputError :message="form.errors.email ?? form.error" />
                </div>

                <div class="mt-6 flex items-center justify-start">
                    <Button
                        class="w-full"
                        :disabled="form.processing"
                        data-test="email-password-reset-link-button"
                    >
                        <LoaderCircle
                            v-if="form.processing"
                            class="h-4 w-4 animate-spin"
                        />
                        Email password reset link
                    </Button>
                </div>
            </form>

            <div
                class="space-x-1 border-t pt-5 text-center text-[13px] text-muted-foreground"
            >
                <span>Or, return to</span>
                <TextLink href="/login">log in</TextLink>
            </div>
        </div>
    </AuthLayout>
</template>
