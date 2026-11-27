<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta } from '#imports';
import EmailedLinkError from '~/keyring/EmailedLinkError.vue';
import { useKeyringNavigate } from '~/keyring/navigate';
import { useSignOut } from '~/keyring/sign-out';
import { pathAndQuery } from '~/lib/here';
import { loadPage, usePageState, usePageTitle } from '~/lib/page';

type Props = {
    /** The address being verified. */
    email: string;
    /** Where the button posts: the link's path on Laravel, without its signature. */
    url: string;
    expires: string;
    signature: string;
};

/**
 * The link in a verification email, opened in the browser only
 * (keyring/emailed-link.ts). Loading it checks the signature (a bad or
 * expired one is a 403). Signed out, Laravel answers a 401
 * `sign-in-to-verify`, which goes to the login page with its message, and
 * signing in from this browser is what verifies the address. Signed in,
 * the button verifies it, by posting the signature in the body, so a mail
 * scanner that fetches the link changes nothing.
 */
definePageMeta({
    middleware: [loadPage(pathAndQuery, { emailed: true })],
});

usePageTitle('Verify your email address');

const page = usePageState<Props>();
const form = useForm({}, { navigate: useKeyringNavigate() });
const { signOut, error: signOutError } = useSignOut();

function submit(): void {
    const { url, expires, signature } = page.value!.props!;

    void form.post(url, { transform: () => ({ expires, signature }) });
}
</script>

<template>
    <EmailedLinkError v-if="page?.error" :error="page.error" />
    <AuthLayout
        v-else-if="page?.props"
        title="Verify your email address"
        description="One more step to finish setting up your account."
    >
        <form
            method="post"
            class="grid gap-6 text-center"
            @submit.prevent="submit"
        >
            <p class="text-sm text-muted-foreground">
                Press the button to confirm that
                <span class="font-medium text-foreground">{{
                    page.props.email
                }}</span>
                is your email address.
            </p>

            <Button type="submit" :disabled="form.processing" class="w-full">
                <Spinner v-if="form.processing" />
                Verify email address
            </Button>

            <InputError :message="form.error" />

            <button
                type="button"
                class="mx-auto block text-sm text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                @click="signOut()"
            >
                Not you? Log out
            </button>

            <InputError :message="signOutError" />
        </form>
    </AuthLayout>
</template>
