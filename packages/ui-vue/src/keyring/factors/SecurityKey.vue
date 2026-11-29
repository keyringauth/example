<script setup lang="ts">
import { onMounted } from 'vue';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import { Button } from '@keyringjs/ui-vue/button';
import { Spinner } from '@keyringjs/ui-vue/spinner';
import type { Challenge } from '@keyringjs/ui-vue/keyring/factors';

const props = defineProps<{ challenge: Challenge }>();

// Ask once straight away. The button is there if the prompt was dismissed.
onMounted(() => {
    void props.challenge.verifyKey();
});
</script>

<template>
    <div class="grid gap-4 text-center">
        <InputError :message="challenge.form.errors.credential" />
        <Button
            class="w-full"
            :disabled="challenge.form.processing"
            @click="challenge.verifyKey()"
        >
            <Spinner v-if="challenge.form.processing" />
            Try again
        </Button>
    </div>
</template>
