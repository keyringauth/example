import { computed, readonly, ref, type ComputedRef, type Ref } from 'vue';

export type ResolvedAppearance = 'light' | 'dark';
export type Appearance = ResolvedAppearance | 'system';

export type UseAppearanceReturn = {
    readonly appearance: Readonly<Ref<Appearance>>;
    readonly resolvedAppearance: ComputedRef<ResolvedAppearance>;
    readonly updateAppearance: (mode: Appearance) => void;
};

/**
 * The appearance the user chose. One for the page, so module state, and
 * only ever changed in the browser: on the server, where one process
 * renders every visitor's page, it stays 'system'.
 */
const currentAppearance = ref<Appearance>('system');

const prefersDark = (): boolean => {
    if (typeof window === 'undefined') {
        return false;
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

const setCookie = (name: string, value: string, days = 365): void => {
    if (typeof document === 'undefined') {
        return;
    }

    const maxAge = days * 24 * 60 * 60;
    document.cookie = `${name}=${value};path=/;max-age=${maxAge};SameSite=Lax`;
};

const getStoredAppearance = (): Appearance => {
    if (typeof window === 'undefined') {
        return 'system';
    }

    return (localStorage.getItem('appearance') as Appearance) || 'system';
};

const isDarkMode = (appearance: Appearance): boolean => {
    return appearance === 'dark' || (appearance === 'system' && prefersDark());
};

const applyTheme = (appearance: Appearance): void => {
    if (typeof document === 'undefined') {
        return;
    }

    const isDark = isDarkMode(appearance);

    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
};

const mediaQuery = (): MediaQueryList | null => {
    if (typeof window === 'undefined') {
        return null;
    }

    return window.matchMedia('(prefers-color-scheme: dark)');
};

const handleSystemThemeChange = (): void => applyTheme(currentAppearance.value);

let initialized = false;

export function initializeTheme(): void {
    if (typeof window === 'undefined') {
        return;
    }

    if (!localStorage.getItem('appearance')) {
        localStorage.setItem('appearance', 'system');
        setCookie('appearance', 'system');
    }

    currentAppearance.value = getStoredAppearance();
    applyTheme(currentAppearance.value);

    // Set up system theme change listener, once.
    if (!initialized) {
        initialized = true;
        mediaQuery()?.addEventListener('change', handleSystemThemeChange);
    }
}

export function useAppearance(): UseAppearanceReturn {
    const resolvedAppearance = computed<ResolvedAppearance>(() =>
        isDarkMode(currentAppearance.value) ? 'dark' : 'light',
    );

    const updateAppearance = (mode: Appearance): void => {
        if (typeof window === 'undefined') {
            return;
        }

        currentAppearance.value = mode;

        // Store in localStorage for client-side persistence...
        localStorage.setItem('appearance', mode);

        // Store in cookie for SSR...
        setCookie('appearance', mode);

        applyTheme(mode);
    };

    return {
        appearance: readonly(currentAppearance),
        resolvedAppearance,
        updateAppearance,
    } as const;
}
