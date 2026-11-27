<script setup lang="ts">
import { Form } from '@keyringjs/ui-vue/adapter';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import PasswordInput from '@keyringjs/ui-vue/components/PasswordInput.vue';
import { Button } from '@keyringjs/ui-vue/button';
import { Label } from '@keyringjs/ui-vue/label';

/**
 * PUT /user/password, which Keyring answers with a flashed status and a
 * redirect back here, or for a user held until they changed it, on to the
 * page they were going to. It signs out the other sessions too.
 */
withDefaults(
    defineProps<{
        /** Off while the user has to change it before going on. */
        cancellable?: boolean;
    }>(),
    { cancellable: false },
);

const emit = defineEmits<{ cancel: [] }>();
</script>

<template>
    <Form
        action="/user/password"
        method="put"
        :options="{ preserveScroll: true }"
        reset-on-success
        :reset-on-error="[
            'password',
            'password_confirmation',
            'current_password',
        ]"
        class="space-y-4"
        @success="cancellable && emit('cancel')"
    >
        <template #default="{ errors, processing }">
            <p class="text-sm text-muted-foreground">
                Use at least 15 characters, or 8 once you have a second factor.
                Your other sessions are signed out.
            </p>

            <div class="grid gap-2">
                <Label for="current_password">Current password</Label>
                <PasswordInput
                    id="current_password"
                    name="current_password"
                    autocomplete="current-password"
                    :autofocus="cancellable"
                />
                <InputError :message="errors.current_password" />
            </div>

            <div class="grid gap-2">
                <Label for="password">New password</Label>
                <PasswordInput
                    id="password"
                    name="password"
                    autocomplete="new-password"
                />
                <InputError :message="errors.password" />
            </div>

            <div class="grid gap-2">
                <Label for="password_confirmation">Confirm new password</Label>
                <PasswordInput
                    id="password_confirmation"
                    name="password_confirmation"
                    autocomplete="new-password"
                />
            </div>

            <div class="flex gap-2">
                <Button :disabled="processing">Save</Button>
                <Button
                    v-if="cancellable"
                    type="button"
                    variant="ghost"
                    @click="emit('cancel')"
                >
                    Cancel
                </Button>
            </div>
        </template>
    </Form>
</template>
