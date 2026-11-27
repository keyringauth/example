<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { XIcon } from 'lucide-vue-next';
import {
    DialogClose,
    DialogContent,
    DialogPortal,
    useForwardPropsEmits,
    type DialogContentEmits,
    type DialogContentProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';
import DialogOverlay from './DialogOverlay.vue';

defineOptions({ inheritAttrs: false });

const props = defineProps<
    DialogContentProps & { class?: HTMLAttributes['class'] }
>();
const emits = defineEmits<DialogContentEmits>();

const forwarded = useForwardPropsEmits(reactiveOmit(props, 'class'), emits);
</script>

<template>
    <DialogPortal data-slot="dialog-portal">
        <DialogOverlay />
        <DialogContent
            data-slot="dialog-content"
            v-bind="{ ...forwarded, ...$attrs }"
            :class="
                cn(
                    'bg-popover text-popover-foreground shadow-dialog data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-[0.97] data-[state=open]:zoom-in-[0.97] data-[state=open]:duration-200 data-[state=closed]:duration-150 ease-out-quint motion-reduce:data-[state=open]:zoom-in-100 motion-reduce:data-[state=closed]:zoom-out-100 fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-xl p-6 sm:max-w-lg',
                    props.class,
                )
            "
        >
            <slot />
            <DialogClose
                class="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-ring absolute top-4 right-4 flex size-7 items-center justify-center rounded-md transition-colors outline-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"
            >
                <XIcon />
                <span class="sr-only">Close</span>
            </DialogClose>
        </DialogContent>
    </DialogPortal>
</template>
