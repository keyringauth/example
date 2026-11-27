// Credit: https://usehooks-ts.com/
import { ref, type Ref } from 'vue';

export type CopiedValue = string | null;
export type CopyFn = (text: string) => Promise<boolean>;
export type UseClipboardReturn = [Ref<CopiedValue>, CopyFn];

export function useClipboard(): UseClipboardReturn {
    const copiedText = ref<CopiedValue>(null);

    const copy: CopyFn = async (text) => {
        if (!navigator?.clipboard) {
            console.warn('Clipboard not supported');

            return false;
        }

        try {
            await navigator.clipboard.writeText(text);
            copiedText.value = text;

            return true;
        } catch (error) {
            console.warn('Copy failed', error);
            copiedText.value = null;

            return false;
        }
    };

    return [copiedText, copy];
}
