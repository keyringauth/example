import {
    inject,
    provide,
    type ComputedRef,
    type InjectionKey,
    type Ref,
} from 'vue';

export const SIDEBAR_COOKIE_NAME = 'sidebar_state';
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
export const SIDEBAR_WIDTH = '16rem';
export const SIDEBAR_WIDTH_MOBILE = '18rem';
export const SIDEBAR_WIDTH_ICON = '3rem';
export const SIDEBAR_KEYBOARD_SHORTCUT = 'b';

export type SidebarContext = {
    state: ComputedRef<'expanded' | 'collapsed'>;
    open: Ref<boolean>;
    setOpen: (open: boolean) => void;
    isMobile: Readonly<Ref<boolean>>;
    openMobile: Ref<boolean>;
    setOpenMobile: (open: boolean) => void;
    toggleSidebar: () => void;
};

const sidebarKey: InjectionKey<SidebarContext> = Symbol('sidebar');

export function provideSidebarContext(context: SidebarContext): void {
    provide(sidebarKey, context);
}

export function useSidebar(): SidebarContext {
    const context = inject(sidebarKey, null);

    if (!context) {
        throw new Error('useSidebar must be used within a SidebarProvider.');
    }

    return context;
}
