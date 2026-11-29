<script setup lang="ts">
import { Button } from '@keyringjs/ui-vue/button';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import type { Challenge } from '@keyringjs/ui-vue/keyring/factors';

withDefaults(
    defineProps<{
        challenge: Challenge;
        /** Until the answer is complete. */
        disabled?: boolean;
    }>(),
    { disabled: false },
);
</script>

<template>
    <Button
        type="submit"
        class="w-full"
        :disabled="disabled || challenge.form.processing"
    >
        <Spinner v-if="challenge.form.processing" />
        <slot />
    </Button>
</template>
