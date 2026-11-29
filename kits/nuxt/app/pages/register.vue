<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import PasswordInput from '@keyringjs/ui-vue/components/PasswordInput.vue';
import TextLink from '@keyringjs/ui-vue/components/TextLink.vue';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta } from '#imports';
import { useKeyringNavigate } from '~/keyring/navigate';
import { usePageTitle } from '~/lib/page';

/**
 * Registering doesn't sign anyone in, and answers the same whether or not
 * the address already has an account: Keyring's answer names the login
 * page, with "check your email", and they sign in once they've followed the
 * link it sent.
 */
definePageMeta({ middleware: ['guest'] });

usePageTitle('Register');

const form = useForm(
    { name: '', email: '', password: '', password_confirmation: '' },
    { navigate: useKeyringNavigate() },
);

function submit(): void {
    void form.post('/register', {
        onFinish: () => form.reset('password', 'password_confirmation'),
    });
}
</script>

<template>
    <AuthLayout
        title="Create an account"
        description="Enter your details below to create your account"
    >
        <form
            method="post"
            class="flex flex-col gap-6"
            :inert="form.processing || undefined"
            @submit.prevent="submit"
        >
            <div class="grid gap-6">
                <div class="grid gap-2">
                    <Label for="name">Name</Label>
                    <Input
                        id="name"
                        v-model="form.name"
                        type="text"
                        required
                        autofocus
                        tabindex="1"
                        autocomplete="name"
                        name="name"
                        placeholder="Full name"
                    />
                    <InputError :message="form.errors.name" class="mt-2" />
                </div>

                <div class="grid gap-2">
                    <Label for="email">Email address</Label>
                    <Input
                        id="email"
                        v-model="form.email"
                        type="email"
                        required
                        tabindex="2"
                        autocomplete="email"
                        name="email"
                        placeholder="email@example.com"
                    />
                    <InputError :message="form.errors.email" />
                </div>

                <div class="grid gap-2">
                    <Label for="password">Password</Label>
                    <PasswordInput
                        id="password"
                        v-model="form.password"
                        required
                        tabindex="3"
                        autocomplete="new-password"
                        name="password"
                        placeholder="Password"
                        passwordrules="minlength: 15;"
                    />
                    <p class="text-xs text-muted-foreground">
                        At least 15 characters. A few words you'll remember work
                        well.
                    </p>
                    <InputError :message="form.errors.password" />
                </div>

                <div class="grid gap-2">
                    <Label for="password_confirmation">Confirm password</Label>
                    <PasswordInput
                        id="password_confirmation"
                        v-model="form.password_confirmation"
                        required
                        tabindex="4"
                        autocomplete="new-password"
                        name="password_confirmation"
                        placeholder="Confirm password"
                        passwordrules="minlength: 15;"
                    />
                    <InputError :message="form.errors.password_confirmation" />
                </div>

                <Button
                    type="submit"
                    class="mt-2 w-full"
                    tabindex="5"
                    data-test="register-user-button"
                >
                    <Spinner v-if="form.processing" />
                    Create account
                </Button>

                <InputError :message="form.error" />

                <p class="text-center text-xs text-muted-foreground">
                    We'll email you a link to verify your address. You can sign
                    in once you've followed it.
                </p>
            </div>

            <div class="text-center text-sm text-muted-foreground">
                Already have an account?
                <TextLink href="/login" tabindex="6">Log in</TextLink>
            </div>
        </form>
    </AuthLayout>
</template>
