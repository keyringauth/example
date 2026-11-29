<script setup lang="ts">
import {
    routes,
    useForm,
    usePasskeyLogin,
} from '@keyringjs/keyring/vue-headless';
import { KeyRound } from 'lucide-vue-next';
import { computed } from 'vue';
import { Button } from '@keyringjs/ui-vue/button';
import { Checkbox } from '@keyringjs/ui-vue/checkbox';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import PasswordInput from '@keyringjs/ui-vue/components/PasswordInput.vue';
import StatusMessage from '@keyringjs/ui-vue/components/StatusMessage.vue';
import TextDivider from '@keyringjs/ui-vue/components/TextDivider.vue';
import TextLink from '@keyringjs/ui-vue/components/TextLink.vue';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta } from '#imports';
import { useKeyringNavigate } from '~/keyring/navigate';
import { useNotice } from '~/keyring/notices';
import { loadPage, usePageProps, usePageTitle } from '~/lib/page';

type Props = {
    /** Keyring's message for whatever sent the visitor here, if flashed. */
    status?: string | null;
    canResetPassword: boolean;
    canRegister: boolean;
};

definePageMeta({
    middleware: ['guest', loadPage(routes.login)],
});

usePageTitle('Log in');

const props = usePageProps<Props>();
const navigate = useKeyringNavigate();
// "Check your email" after registering, "you've been signed out", or why a
// sign in ran out: carried here from the answer that said so.
const notice = useNotice();
const form = useForm(
    { email: '', password: '', remember: false },
    { navigate },
);

// Passkeys show up in the email field's autofill, or behind the button.
const passkey = usePasskeyLogin({
    autofill: true,
    remember: () => form.remember,
    navigate,
});
const {
    supported: passkeySupported,
    processing: passkeyProcessing,
    error: passkeyError,
} = passkey;

const message = computed(() =>
    notice.value && !notice.value.error
        ? notice.value.message
        : props.value.status,
);

function submit(): void {
    void form.post(routes.login, { onFinish: () => form.reset('password') });
}
</script>

<template>
    <AuthLayout
        title="Log in to your account"
        description="Enter your email and password below to log in"
    >
        <StatusMessage v-if="message" class="mb-6">{{ message }}</StatusMessage>

        <form
            method="post"
            class="flex flex-col gap-6"
            @submit.prevent="submit"
        >
            <div class="grid gap-5">
                <div class="grid gap-2">
                    <Label for="email">Email address</Label>
                    <Input
                        id="email"
                        v-model="form.email"
                        type="email"
                        name="email"
                        required
                        autofocus
                        tabindex="1"
                        autocomplete="username webauthn"
                        placeholder="email@example.com"
                    />
                    <InputError
                        :message="
                            form.errors.email ??
                            (notice?.error ? notice.message : undefined)
                        "
                    />
                </div>

                <div class="grid gap-2">
                    <div class="flex items-center">
                        <Label for="password">Password</Label>
                        <TextLink
                            v-if="props.canResetPassword"
                            href="/forgot-password"
                            class="ml-auto text-[13px]"
                            tabindex="5"
                        >
                            Forgot your password?
                        </TextLink>
                    </div>
                    <PasswordInput
                        id="password"
                        v-model="form.password"
                        name="password"
                        required
                        tabindex="2"
                        autocomplete="current-password"
                        placeholder="Password"
                    />
                    <InputError :message="form.errors.password" />
                </div>

                <div class="flex items-center gap-2.5">
                    <Checkbox
                        id="remember"
                        v-model="form.remember"
                        name="remember"
                        tabindex="3"
                    />
                    <Label for="remember">Remember me</Label>
                </div>

                <Button
                    type="submit"
                    class="mt-1 w-full"
                    tabindex="4"
                    :disabled="form.processing"
                    data-test="login-button"
                >
                    <Spinner v-if="form.processing" />
                    Log in
                </Button>

                <InputError :message="form.error" />
            </div>

            <div v-if="passkeySupported" class="grid gap-4">
                <TextDivider>or</TextDivider>
                <Button
                    type="button"
                    variant="outline"
                    class="w-full"
                    :disabled="passkeyProcessing"
                    @click="passkey.signIn()"
                >
                    <Spinner v-if="passkeyProcessing" />
                    <KeyRound v-else />
                    Sign in with a passkey
                </Button>
                <InputError :message="passkeyError" />
            </div>

            <div
                v-if="props.canRegister"
                class="text-center text-sm text-muted-foreground"
            >
                Don't have an account?
                <TextLink href="/register" tabindex="5">Sign up</TextLink>
            </div>
        </form>
    </AuthLayout>
</template>
