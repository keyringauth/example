<script setup lang="ts">
import { computed, h, ref } from 'vue';
import { makeDefault } from '@keyringjs/keyring/vue';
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
import { report, run, succeed } from '@keyringjs/ui-vue/keyring/actions';
import {
    fieldError,
    type FrozenChange,
    frozenFrom,
    type Proof,
    removeMethod,
    renameMethod,
} from '@keyringjs/ui-vue/keyring/changes';
import { Ago, Details } from '@keyringjs/ui-vue/keyring/details';
import { infoFor } from '@keyringjs/ui-vue/keyring/factor-info';
import { fullDate, shortDate } from '@keyringjs/ui-vue/keyring/format';
import { Label } from '@keyringjs/ui-vue/label';

const props = defineProps<{
    authenticator: AuthenticatorRow;
    signOutOthers: boolean;
    /** When the freeze ends, if there is one. */
    frozenUntil: string | null;
}>();

const emit = defineEmits<{
    regenerate: [];
    /** Keyring refused a change while frozen: say why, and offer a proof. */
    frozen: [change: FrozenChange];
}>();

const renaming = ref(false);
const name = ref(props.authenticator.name);
const askPassword = ref(false);
const password = ref('');
const { label, icon, note } = infoFor(props.authenticator.factor);
const isRecovery = props.authenticator.factor === 'recovery';

// The freeze holds this one: changing it is refused for now, unless
// proved, which the refusal offers.
const onHold = computed(() =>
    props.authenticator.frozen && props.frozenUntil
        ? [
              'on hold until ',
              h(
                  'time',
                  {
                      datetime: props.frozenUntil,
                      title: fullDate(props.frozenUntil),
                  },
                  shortDate(props.frozenUntil),
              ),
          ]
        : null,
);

// Removing the last second factor needs the password, which must then be
// long enough on its own. Keyring answers 422 on `password` without one.
// While the account is frozen, removing one it has had a while is refused,
// unless a proof goes with it.
async function remove(withPassword?: string) {
    const id = props.authenticator.id;
    const send = (proof?: Proof) =>
        removeMethod(id, {
            password: withPassword,
            signOutOthers: props.signOutOthers,
            proof,
        });

    try {
        succeed(await send());
    } catch (error) {
        const refused = frozenFrom(error);

        if (withPassword === undefined && fieldError(error, 'password')) {
            askPassword.value = true;
        } else if (refused) {
            askPassword.value = false;
            emit('frozen', {
                refused,
                change: { action: 'remove', target: id },
                retry: async (proof) => {
                    succeed(await send(proof));
                },
            });
        } else {
            report(error);
        }
    }
}

// Renaming one the account has had a while is refused while frozen too.
async function rename() {
    const id = props.authenticator.id;
    const newName = name.value;

    try {
        succeed(await renameMethod(id, newName));
        renaming.value = false;
    } catch (error) {
        const refused = frozenFrom(error);

        if (refused) {
            emit('frozen', {
                refused,
                change: { action: 'rename', target: id, name: newName },
                retry: async (proof) => {
                    succeed(await renameMethod(id, newName, proof));
                    renaming.value = false;
                },
            });
        } else {
            report(error);
        }
    }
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
                <Details
                    v-if="isRecovery"
                    :parts="[
                        `${authenticator.remaining ?? 0} ${authenticator.remaining === 1 ? 'code' : 'codes'} left`,
                        authenticator.replace &&
                            'one has been used, so make a new set and save it',
                        onHold,
                    ]"
                />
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
                        onHold,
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
