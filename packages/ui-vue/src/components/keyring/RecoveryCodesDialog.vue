<script lang="ts">
export type Recovery = {
    codes: string[];
    enrollment?: Record<string, any>;
    /** The page the user was going to before being sent to add a method. */
    continue?: string;
} | null;
</script>

<script setup lang="ts">
import { Copy } from 'lucide-vue-next';
import { ref } from 'vue';
import { confirmEnrollment } from '@keyringjs/keyring/vue';
import { Button } from '@keyringjs/ui-vue/button';
import { useClipboard } from '@keyringjs/ui-vue/composables/useClipboard';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-vue/dialog';
import { report, succeed } from '@keyringjs/ui-vue/keyring/actions';
import { frozenFrom, type Refused } from '@keyringjs/ui-vue/keyring/changes';
import { Spinner } from '@keyringjs/ui-vue/spinner';

/**
 * Shows recovery codes once. Fresh codes from "Make new codes" only replace
 * the old ones after the user confirms they saved them.
 */
const props = withDefaults(
    defineProps<{
        recovery: Recovery;
        /** Also end the account's other sessions when a new set is saved. */
        signOutOthers?: boolean;
        /**
         * Keyring refused to save the new set because the account froze its
         * sign-in methods since the set was made. That set is spent. A prop
         * (`@frozen`), so without it the refusal is a toast.
         */
        onFrozen?: (refused: Refused) => void;
    }>(),
    { signOutOthers: false, onFrozen: undefined },
);

const emit = defineEmits<{ close: [] }>();

const [, copy] = useClipboard();
const saving = ref(false);

async function done() {
    const enrollment = props.recovery?.enrollment;

    if (enrollment) {
        saving.value = true;

        try {
            succeed(
                await confirmEnrollment('recovery', enrollment, {
                    sign_out_others: props.signOutOthers,
                }),
                { success: 'New recovery codes saved.', reload: false },
            );
        } catch (error) {
            const refused = frozenFrom(error);

            if (refused && props.onFrozen) {
                props.onFrozen(refused);
            } else {
                report(error);
            }

            return;
        } finally {
            saving.value = false;
        }
    }

    emit('close');
}

function onOpenChange(open: boolean) {
    if (!open && !props.recovery?.enrollment) {
        emit('close');
    }
}
</script>

<template>
    <Dialog :open="recovery !== null" @update:open="onOpenChange">
        <!-- Codes are shown once, so only the buttons close this. -->
        <DialogContent @interact-outside="(event) => event.preventDefault()">
            <DialogHeader>
                <DialogTitle>Save your recovery codes</DialogTitle>
                <DialogDescription>
                    Each code works once. Keep them somewhere safe, like a
                    password manager. They get you in if you lose your other
                    sign-in methods.
                </DialogDescription>
            </DialogHeader>

            <ul class="grid gap-2 rounded-lg bg-muted p-4 font-mono text-sm">
                <li v-for="code in recovery?.codes" :key="code">{{ code }}</li>
            </ul>

            <DialogFooter class="gap-2">
                <Button
                    variant="outline"
                    @click="copy(recovery?.codes.join('\n') ?? '')"
                >
                    <Copy />
                    Copy
                </Button>
                <Button :disabled="saving" @click="done()">
                    <Spinner v-if="saving" />
                    {{
                        recovery?.continue
                            ? 'I’ve saved these, continue'
                            : 'I’ve saved these'
                    }}
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
