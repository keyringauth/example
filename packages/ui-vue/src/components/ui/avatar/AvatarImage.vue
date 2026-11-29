<script setup lang="ts">
import { AvatarImage, type AvatarImageProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    Partial<AvatarImageProps> & { class?: HTMLAttributes['class'] }
>();
</script>

<template>
    <!-- Radix renders no <img> until one loads: neither does reka's. -->
    <AvatarImage
        v-if="props.src"
        data-slot="avatar-image"
        :src="props.src"
        :class="cn('aspect-square size-full', props.class)"
    />
</template>
