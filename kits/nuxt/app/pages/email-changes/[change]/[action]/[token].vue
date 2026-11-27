<script setup lang="ts">
import { useForm } from '@keyringjs/keyring/vue-headless';
import { computed } from 'vue';
import { Button } from '@keyringjs/ui-vue/button';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import { definePageMeta, useRoute } from '#imports';
import EmailedLinkError from '~/keyring/EmailedLinkError.vue';
import { useKeyringNavigate } from '~/keyring/navigate';
import { pathAndQuery } from '~/lib/here';
import { loadPage, usePageState, usePageTitle } from '~/lib/page';

type Props = {
    action: 'confirm' | 'revert';
    /** Where the button posts: the link's path on Laravel, without its token. */
    url: string;
    token: string;
};

/**
 * The links an email change sends, to confirm it or undo it, opened in the
 * browser only (keyring/emailed-link.ts). Nothing changes until the button
 * is pressed, so mail scanners that open links can't confirm or revert
 * anything, and the button posts the token in the body, not in a URL a
 * second time.
 */
definePageMeta({
    middleware: [loadPage(pathAndQuery, { emailed: true })],
});

const route = useRoute();

usePageTitle(() =>
    route.params.action === 'confirm'
        ? 'Confirm email change'
        : 'Undo email change',
);

const page = usePageState<Props>();
const form = useForm({}, { navigate: useKeyringNavigate() });
const confirming = computed(() => page.value?.props?.action === 'confirm');

function submit(): void {
    const { url, token } = page.value!.props!;

    void form.post(url, { transform: () => ({ token }) });
}
</script>

<template>
    <EmailedLinkError v-if="page?.error" :error="page.error" />
    <AuthLayout
        v-else-if="page?.props"
        title="Email address change"
        description="Someone asked to change the email address on your account."
    >
        <form
            method="post"
            class="grid gap-6 text-center"
            @submit.prevent="submit"
        >
            <p class="text-sm text-muted-foreground">
                {{
                    confirming
                        ? 'Press the button to confirm this email address change.'
                        : 'Didn’t ask for this? Undo it to put your old address back. Every session will be signed out, and sign-in methods added shortly before the change or since will be removed.'
                }}
            </p>

            <Button
                type="submit"
                :variant="confirming ? 'default' : 'destructive'"
                :disabled="form.processing"
                class="w-full"
            >
                <Spinner v-if="form.processing" />
                {{
                    confirming
                        ? 'Confirm the change'
                        : 'This wasn’t me, undo it'
                }}
            </Button>

            <InputError :message="form.error" />
        </form>
    </AuthLayout>
</template>
