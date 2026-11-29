<script setup lang="ts">
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import PasswordInput from '@keyringjs/ui-vue/components/PasswordInput.vue';
import { Label } from '@keyringjs/ui-vue/label';
import type { Challenge } from '@keyringjs/ui-vue/keyring/factors';
import SubmitButton from './SubmitButton.vue';

const props = defineProps<{ challenge: Challenge }>();
</script>

<template>
    <form
        method="post"
        class="grid gap-6"
        @submit.prevent="props.challenge.submit()"
    >
        <div class="grid gap-2">
            <Label for="password">Password</Label>
            <!-- eslint-disable-next-line vue/no-mutating-props -->
            <PasswordInput
                id="password"
                v-model="props.challenge.form.password"
                autocomplete="current-password"
                autofocus
                required
            />
            <InputError :message="challenge.form.errors.password" />
        </div>
        <SubmitButton :challenge="challenge">Continue</SubmitButton>
    </form>
</template>
