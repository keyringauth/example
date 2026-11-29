<script setup lang="ts">
import { h, ref } from 'vue';
import {
    KeyringRequestError,
    makeDefault,
    removeAuthenticator,
    renameAuthenticator,
} from '@keyringjs/keyring/vue';
import { router } from '@keyringjs/ui-vue/adapter';
import RowIcon from '@keyringjs/ui-vue/components/keyring/RowIcon.vue';
import type { AuthenticatorRow } from '@keyringjs/ui-vue/components/keyring/SignInMethods.vue';
import { Badge } from '@keyringjs/ui-vue/badge';
import { Button } from '@keyringjs/ui-vue/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-vue/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@keyringjs/ui-vue/dropdown-menu';
import { Input } from '@keyringjs/ui-vue/input';
import { run } from '@keyringjs/ui-vue/keyring/actions';
import { Ago, Details } from '@keyringjs/ui-vue/keyring/details';
import { infoFor } from '@keyringjs/ui-vue/keyring/factor-info';
import { Label } from '@keyringjs/ui-vue/label';

const props = defineProps<{
    authenticator: AuthenticatorRow;
    signOutOthers: boolean;
}>();

const emit = defineEmits<{ regenerate: [] }>();

const renaming = ref(false);
const name = ref(props.authenticator.name);
const askPassword = ref(false);
const password = ref('');
const { label, icon, note } = infoFor(props.authenticator.factor);
const isRecovery = props.authenticator.factor === 'recovery';

// Removing the last second factor needs the password, which must then be
// long enough on its own. Keyring answers 422 on `password` without one.
async function remove(withPassword?: string) {
    let needsPassword = false;
    const removed = await run(
        () =>
            removeAuthenticator(props.authenticator.id, withPassword, {
                signOutOthers: props.signOutOthers,
            }).catch((error: unknown) => {
                if (
                    withPassword === undefined &&
                    error instanceof KeyringRequestError &&
                    error.errors.password
                ) {
                    needsPassword = true;

                    return null;
                }

                throw error;
            }),
        { reload: false },
    );

    if (needsPassword) {
        askPassword.value = true;
    } else if (removed) {
        router.reload();
    }
}

async function rename() {
    await run(() => renameAuthenticator(props.authenticator.id, name.value));
    renaming.value = false;
}

function recoveryText(): string {
    const { remaining, replace } = props.authenticator;

    return `${remaining ?? 0} ${remaining === 1 ? 'code' : 'codes'} left${replace ? ' · one has been used, so make a new set and save it' : ''}`;
}
</script>

<template>
    <li class="flex items-center gap-3 px-4 py-3">
        <RowIcon :icon="icon" />

        <div class="min-w-0 flex-1">
            <form
                v-if="renaming"
                method="post"
                class="flex gap-2"
                @submit.prevent="rename()"
            >
                <Input v-model="name" autofocus :maxlength="64" class="h-8" />
                <Button size="sm" type="submit">Save</Button>
            </form>
            <p v-else class="flex items-center gap-2 text-sm font-medium">
                <span class="truncate">{{ authenticator.name }}</span>
                <Badge v-if="authenticator.isDefault" variant="secondary">
                    Default
                </Badge>
                <Badge v-if="authenticator.replace" variant="warning">
                    Make a new set
                </Badge>
            </p>
            <p class="text-xs text-muted-foreground">
                <template v-if="isRecovery">{{ recoveryText() }}</template>
                <Details
                    v-else
                    :parts="[
                        label,
                        note,
                        authenticator.hint,
                        h(Ago, {
                            prefix: 'last used',
                            at: authenticator.lastUsedAt,
                        }),
                    ]"
                />
            </p>
        </div>

        <DropdownMenu :modal="false">
            <DropdownMenuTrigger as-child>
                <Button variant="secondary" size="sm">Manage</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem
                    v-if="isRecovery"
                    @select="emit('regenerate')"
                >
                    Make new codes
                </DropdownMenuItem>
                <template v-else>
                    <DropdownMenuItem @select="renaming = true">
                        Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        v-if="!authenticator.isDefault"
                        @select="run(() => makeDefault(authenticator.id))"
                    >
                        Use by default
                    </DropdownMenuItem>
                </template>
                <DropdownMenuItem variant="destructive" @select="remove()">
                    Remove
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>

        <Dialog v-model:open="askPassword">
            <DialogContent>
                <form
                    method="post"
                    class="space-y-4"
                    @submit.prevent="remove(password)"
                >
                    <DialogHeader>
                        <DialogTitle>
                            Remove your last second factor?
                        </DialogTitle>
                        <DialogDescription>
                            You'll sign in with just your password, so it needs
                            to be long enough on its own. Enter it to go on.
                        </DialogDescription>
                    </DialogHeader>
                    <div class="grid gap-2">
                        <Label :for="`password-${authenticator.id}`">
                            Password
                        </Label>
                        <Input
                            :id="`password-${authenticator.id}`"
                            v-model="password"
                            type="password"
                            autocomplete="current-password"
                            autofocus
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            @click="askPassword = false"
                        >
                            Cancel
                        </Button>
                        <Button type="submit" variant="destructive">
                            Remove
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    </li>
</template>
