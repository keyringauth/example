<script setup lang="ts">
import { Eye, EyeOff } from 'lucide-vue-next';
import { ref, type HTMLAttributes } from 'vue';
import { Input } from '@keyringjs/ui-vue/input';
import { cn } from '@keyringjs/ui-vue/utils';

defineOptions({ inheritAttrs: false });

const props = defineProps<{ class?: HTMLAttributes['class'] }>();

const model = defineModel<string>();
const showPassword = ref(false);
</script>

<template>
    <div class="relative">
        <Input
            v-model="model"
            v-bind="$attrs"
            :type="showPassword ? 'text' : 'password'"
            :class="cn('pr-10', props.class)"
        />
        <button
            type="button"
            class="absolute inset-y-0 right-0 flex items-center rounded-r-md px-3 text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none"
            :aria-label="showPassword ? 'Hide password' : 'Show password'"
            tabindex="-1"
            @click="showPassword = !showPassword"
        >
            <EyeOff v-if="showPassword" class="size-4" />
            <Eye v-else class="size-4" />
        </button>
    </div>
</template>
