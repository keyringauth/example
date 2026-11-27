import { onMounted, onScopeDispose, readonly, ref, type Ref } from 'vue';

const MOBILE_BREAKPOINT = 768;

/**
 * Whether the window is narrower than a tablet. False on the server and
 * until the component has mounted, as the React kits' is, so the page
 * hydrates as it was rendered and only then switches.
 */
export function useIsMobile(): Readonly<Ref<boolean>> {
    const mobile = ref(false);
    let stop = () => {};

    onMounted(() => {
        const mql = window.matchMedia(
            `(max-width: ${MOBILE_BREAKPOINT - 1}px)`,
        );
        const update = () => {
            mobile.value = mql.matches;
        };

        update();
        mql.addEventListener('change', update);
        stop = () => mql.removeEventListener('change', update);
    });

    onScopeDispose(() => stop());

    return readonly(mobile);
}
