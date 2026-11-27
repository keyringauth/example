<script setup lang="ts">
import { reactiveOmit } from '@vueuse/core';
import { CheckIcon } from 'lucide-vue-next';
import {
    CheckboxIndicator,
    CheckboxRoot,
    useForwardPropsEmits,
    type CheckboxRootEmits,
    type CheckboxRootProps,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../../lib/utils';

const props = defineProps<
    CheckboxRootProps & { class?: HTMLAttributes['class'] }
>();
const emits = defineEmits<CheckboxRootEmits>();

const forwarded = useForwardPropsEmits(reactiveOmit(props, 'class'), emits);
</script>

<template>
    <CheckboxRoot
        data-slot="checkbox"
        v-bind="forwarded"
        :class="
            cn(
                'peer bg-field shadow-field data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:shadow-primary focus-visible:outline-ring aria-invalid:ring-destructive aria-invalid:ring-1 size-4 shrink-0 cursor-pointer rounded-[4px] transition-[background-color,box-shadow] duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
                props.class,
            )
        "
    >
        <CheckboxIndicator
            data-slot="checkbox-indicator"
            class="flex items-center justify-center text-current transition-none"
        >
            <CheckIcon class="size-3.5" :stroke-width="3" />
        </CheckboxIndicator>
    </CheckboxRoot>
</template>
