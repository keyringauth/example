<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { computed } from 'vue';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import PasswordInput from '@keyringjs/ui-vue/components/PasswordInput.vue';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { useRoute } from '#imports';
import { useKeyringNavigate } from '~/keyring/navigate';
import { usePageTitle } from '~/lib/page';

/**
 * The password reset link: /reset-password/{token}?email=..., at Keyring's
 * path, opened in the browser only (keyring/emailed-link.ts). The token is
 * in the path and the address in the query, so there's nothing to load
 * from Laravel before posting them.
 */
usePageTitle('Reset password');

const route = useRoute();
const token = computed(() => String(route.params.token));
const email = computed(() =>
    typeof route.query.email === 'string' ? route.query.email : '',
);
const form = useForm(
    { password: '', password_confirmation: '' },
    { navigate: useKeyringNavigate() },
);

function submit(): void {
    void form.post('/reset-password', {
        transform: (data) => ({
            ...data,
            token: token.value,
            email: email.value,
        }),
        onFinish: () => form.reset('password', 'password_confirmation'),
    });
}
</script>

<template>
    <AuthLayout
        title="Reset password"
        description="Please enter your new password below"
    >
        <form method="post" @submit.prevent="submit">
            <div class="grid gap-6">
                <div class="grid gap-2">
                    <Label for="email">Email</Label>
                    <Input
                        id="email"
                        type="email"
                        name="email"
                        autocomplete="email"
                        :model-value="email"
                        class="mt-1 block w-full"
                        readonly
                    />
                    <InputError :message="form.errors.email" class="mt-2" />
                </div>

                <div class="grid gap-2">
                    <Label for="password">Password</Label>
                    <PasswordInput
                        id="password"
                        v-model="form.password"
                        name="password"
                        autocomplete="new-password"
                        class="mt-1 block w-full"
                        autofocus
                        placeholder="Password"
                    />
                    <InputError :message="form.errors.password" />
                </div>

                <div class="grid gap-2">
                    <Label for="password_confirmation">Confirm password</Label>
                    <PasswordInput
                        id="password_confirmation"
                        v-model="form.password_confirmation"
                        name="password_confirmation"
                        autocomplete="new-password"
                        class="mt-1 block w-full"
                        placeholder="Confirm password"
                    />
                    <InputError
                        :message="form.errors.password_confirmation"
                        class="mt-2"
                    />
                </div>

                <Button
                    type="submit"
                    class="mt-4 w-full"
                    :disabled="form.processing"
                    data-test="reset-password-button"
                >
                    <Spinner v-if="form.processing" />
                    Reset password
                </Button>

                <InputError :message="form.error" />
            </div>
        </form>
    </AuthLayout>
</template>
