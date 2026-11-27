<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Link, type Href, type Method } from '@keyringjs/ui-vue/adapter';
import { cn } from '@keyringjs/ui-vue/utils';

const props = defineProps<{
    href: Href;
    method?: Method;
    as?: 'a' | 'button';
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <Link
        :href="href"
        :method="method"
        :as="as"
        :class="
            cn(
                'text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500',
                props.class,
            )
        "
    >
        <slot />
    </Link>
</template>
