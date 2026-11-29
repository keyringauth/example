<script setup lang="ts">
import { Avatar, AvatarFallback, AvatarImage } from '@keyringjs/ui-vue/avatar';
import { getInitials } from '@keyringjs/ui-vue/composables/useInitials';

/** What's shown of a user: any user type with these will do. */
type User = {
    name: string;
    email: string;
    avatar?: string;
};

withDefaults(defineProps<{ user: User; showEmail?: boolean }>(), {
    showEmail: false,
});
</script>

<template>
    <Avatar class="size-7 overflow-hidden rounded-full shadow-raised">
        <AvatarImage :src="user.avatar" :alt="user.name" />
        <AvatarFallback
            class="rounded-full bg-linear-to-b from-accent-0 to-accent-50 text-[11px] font-medium text-accent-800 dark:from-deep-gray-700 dark:to-deep-gray-800 dark:text-gray-200"
        >
            {{ getInitials(user.name) }}
        </AvatarFallback>
    </Avatar>
    <div class="grid flex-1 text-left text-sm leading-tight">
        <span class="truncate font-medium">{{ user.name }}</span>
        <span v-if="showEmail" class="truncate text-xs text-muted-foreground">
            {{ user.email }}
        </span>
    </div>
</template>
