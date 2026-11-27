<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta } from '#imports';
import EmailedLinkError from '~/keyring/EmailedLinkError.vue';
import { useKeyringNavigate } from '~/keyring/navigate';
import { pathAndQuery } from '~/lib/here';
import { loadPage, usePageState, usePageTitle } from '~/lib/page';

type Props = {
    device: string;
    /** Where the button posts: the link's path on Laravel, without its signature. */
    url: string;
    expires: string;
    signature: string;
};

/**
 * The "this wasn't me" link from a new sign-in email, opened in the browser
 * only (keyring/emailed-link.ts). Nothing happens until the button is
 * pressed, which posts the link's signature in the body, the only place
 * Keyring reads it from. `device-reported` names the login page, which
 * navigate follows.
 */
definePageMeta({
    middleware: [loadPage(pathAndQuery, { emailed: true })],
});

usePageTitle('Secure your account');

const page = usePageState<Props>();
const form = useForm({}, { navigate: useKeyringNavigate() });

function submit(): void {
    const { url, expires, signature } = page.value!.props!;

    void form.post(url, { transform: () => ({ expires, signature }) });
}
</script>

<template>
    <EmailedLinkError v-if="page?.error" :error="page.error" />
    <AuthLayout
        v-else-if="page?.props"
        title="Wasn’t you?"
        description="Someone signed in to your account from a new device."
    >
        <form
            method="post"
            class="grid gap-6 text-center"
            @submit.prevent="submit"
        >
            <p class="text-sm text-muted-foreground">
                This signs out {{ page.props.device }} and every “remember me”
                sign-in. Change your password afterwards if you think someone
                knows it.
            </p>

            <Button
                type="submit"
                variant="destructive"
                :disabled="form.processing"
                class="w-full"
            >
                <Spinner v-if="form.processing" />
                Sign that device out
            </Button>

            <InputError :message="form.error" />
        </form>
    </AuthLayout>
</template>
