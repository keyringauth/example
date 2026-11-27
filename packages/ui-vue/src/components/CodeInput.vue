<script setup lang="ts">
import { computed, onMounted, ref, type HTMLAttributes } from 'vue';
import { focusUnlessTyping } from '@keyringjs/ui-vue/lib/autofocus';
import { cn } from '@keyringjs/ui-vue/utils';

/**
 * A numeric one-time code, drawn as one box per digit in two groups with a
 * dash between them (123–456, 1234–5678).
 *
 * Under the boxes is one ordinary input, so a <Label for="id"> names it,
 * the browser can autofill it (autocomplete="one-time-code") and forms and
 * tests fill it like any other field. Typing moves along by itself,
 * backspace steps back, and whatever arrives (typed, pasted or autofilled,
 * "123 456" or "123-456") is cut down to its digits.
 */
const props = withDefaults(
    defineProps<{
        id: string;
        length: number;
        invalid?: boolean;
        autofocus?: boolean;
        disabled?: boolean;
        class?: HTMLAttributes['class'];
        ariaDescribedby?: string;
    }>(),
    { invalid: false, autofocus: false, disabled: false },
);

const value = defineModel<string>({ default: '' });

const focused = ref(false);
const input = ref<HTMLInputElement | null>(null);

// As React's autoFocus does, also when the field appears after the page
// has loaded (the autofocus attribute alone only works on a page load),
// unless another field is being typed in (lib/autofocus.ts).
onMounted(() => {
    if (props.autofocus) {
        focusUnlessTyping(input.value);
    }
});
const firstGroup = computed(() => Math.ceil(props.length / 2));
// The box the next digit goes in, or the last one once they're all in.
const current = computed(() => Math.min(value.value.length, props.length - 1));

function onInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, props.length);

    // Keep the field showing what the model holds, even when that's the
    // same as before (a letter typed is dropped).
    input.value = digits;
    value.value = digits;
}

// Digits only ever go on the end, so keep the caret there.
function onSelect(event: Event) {
    const input = event.target as HTMLInputElement;
    const end = input.value.length;

    if (input.selectionStart !== end || input.selectionEnd !== end) {
        input.setSelectionRange(end, end);
    }
}

function boxes(from: number, count: number): number[] {
    return Array.from({ length: count }, (_, index) => from + index);
}
</script>

<template>
    <div :class="cn('relative w-full', disabled && 'opacity-50', props.class)">
        <div
            aria-hidden="true"
            class="flex w-full items-center justify-center gap-2"
        >
            <div
                class="flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2"
            >
                <div
                    v-for="index in boxes(0, firstGroup)"
                    :key="index"
                    :data-active="(focused && index === current) || undefined"
                    :class="
                        cn(
                            'relative flex aspect-[5/6] max-w-12 min-w-0 flex-1 items-center justify-center rounded-lg bg-field text-xl font-medium tabular-nums shadow-field transition-[box-shadow] duration-150 sm:text-2xl',
                            invalid && 'ring-1 ring-destructive',
                            'data-[active]:ring-2 data-[active]:ring-ring',
                        )
                    "
                >
                    {{ value[index] }}
                    <span
                        v-if="
                            focused &&
                            index === current &&
                            value.length < length
                        "
                        class="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                        <span
                            class="h-6 w-0.5 animate-caret-blink rounded-full bg-ring motion-reduce:animate-none"
                        />
                    </span>
                </div>
            </div>
            <span class="h-0.5 w-2.5 shrink-0 rounded-full bg-input sm:w-3" />
            <div
                class="flex min-w-0 flex-1 items-center justify-start gap-1.5 sm:gap-2"
            >
                <div
                    v-for="index in boxes(firstGroup, length - firstGroup)"
                    :key="index"
                    :data-active="(focused && index === current) || undefined"
                    :class="
                        cn(
                            'relative flex aspect-[5/6] max-w-12 min-w-0 flex-1 items-center justify-center rounded-lg bg-field text-xl font-medium tabular-nums shadow-field transition-[box-shadow] duration-150 sm:text-2xl',
                            invalid && 'ring-1 ring-destructive',
                            'data-[active]:ring-2 data-[active]:ring-ring',
                        )
                    "
                >
                    {{ value[index] }}
                    <span
                        v-if="
                            focused &&
                            index === current &&
                            value.length < length
                        "
                        class="pointer-events-none absolute inset-0 flex items-center justify-center"
                    >
                        <span
                            class="h-6 w-0.5 animate-caret-blink rounded-full bg-ring motion-reduce:animate-none"
                        />
                    </span>
                </div>
            </div>
        </div>

        <!-- Over the boxes, but unseen: its text, caret and selection are
             transparent. 16px keeps iOS from zooming in. -->
        <input
            :id="id"
            ref="input"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            autocapitalize="none"
            :spellcheck="false"
            required
            :autofocus="autofocus"
            :disabled="disabled"
            :aria-invalid="invalid || undefined"
            :aria-describedby="ariaDescribedby"
            :value="value"
            class="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent disabled:cursor-not-allowed"
            @input="onInput"
            @select="onSelect"
            @focus="focused = true"
            @blur="focused = false"
        />
    </div>
</template>
