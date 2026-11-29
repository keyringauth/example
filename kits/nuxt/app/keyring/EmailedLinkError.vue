<script setup lang="ts">
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import AuthLayout from '@keyringjs/ui-vue/layouts/AuthLayout.vue';
import { badLink } from './emailed-link';

/**
 * A link that doesn't work, or a page that couldn't load for some other
 * reason (no answer, too many attempts, a server error), which isn't the
 * link's fault: trying again later may well work.
 */
defineProps<{ error: { message: string; status: number | null } }>();
</script>

<template>
    <AuthLayout
        v-if="error.status !== null && badLink.includes(error.status)"
        title="This link doesn’t work"
        description="It may have expired, or been used already."
    >
        <InputError class="text-center" :message="error.message" />
    </AuthLayout>
    <AuthLayout
        v-else
        title="Something went wrong"
        description="This page couldn’t load. Try again in a moment."
    >
        <InputError
            v-if="error.status === 429"
            class="text-center"
            :message="error.message"
        />
    </AuthLayout>
</template>
