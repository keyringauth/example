<script lang="ts">
/** The factor being added, how it reads, and what Keyring said last. */
export type PasswordToAdd = {
    factor: string;
    /** As it reads after "add", such as "a passkey". */
    label: string;
    error?: string;
} | null;
</script>

<script setup lang="ts">
import { ref, watch } from 'vue';
import InputError from '@keyringjs/ui-vue/components/InputError.vue';
import { Button } from '@keyringjs/ui-vue/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-vue/dialog';
import { Input } from '@keyringjs/ui-vue/input';
import { Label } from '@keyringjs/ui-vue/label';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * Asks for the current password before adding a second factor, while the
 * account has none it has had a while. Keyring takes it when the adding
 * begins, so someone who got into the session can't add a factor of
 * their own that the owner would then be asked for.
 */
const props = defineProps<{
    asking: PasswordToAdd;
    processing: boolean;
}>();

const emit = defineEmits<{ submit: [password: string]; cancel: [] }>();

const password = ref('');

// What was typed goes when it closes.
watch(
    () => props.asking === null,
    (closed) => {
        if (closed) {
            password.value = '';
        }
    },
);

function onOpenChange(open: boolean) {
    if (!open) {
        emit('cancel');
    }
}
</script>

<template>
    <Dialog :open="asking !== null" @update:open="onOpenChange">
        <DialogContent>
            <form
                method="post"
                class="space-y-4"
                @submit.prevent="emit('submit', password)"
            >
                <DialogHeader>
                    <DialogTitle>Enter your password</DialogTitle>
                    <DialogDescription>
                        Enter your password to add {{ asking?.label }}. Until
                        you’ve had a second factor for a week, adding one takes
                        it, so no one else who gets into this session can add
                        their own.
                    </DialogDescription>
                </DialogHeader>
                <div class="grid gap-2">
                    <Label for="password-to-add">Password</Label>
                    <Input
                        id="password-to-add"
                        v-model="password"
                        type="password"
                        autocomplete="current-password"
                        :aria-invalid="asking?.error ? true : undefined"
                        autofocus
                    />
                    <InputError :message="asking?.error" />
                </div>
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        @click="emit('cancel')"
                    >
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        :disabled="processing || password === ''"
                    >
                        <Spinner v-if="processing" />
                        Continue
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
