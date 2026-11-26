export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
};

/** GET /api/me: the props every Inertia page shares, for the layouts. */
export type SharedProps = {
    name: string;
    auth: { user: User | null };
    replaceRecoveryCodes: boolean;
    sidebarOpen: boolean;
};

export type BreadcrumbItem = {
    title: string;
    href: string;
};

export type NavItem = {
    title: string;
    href: string;
    icon?: import('lucide-react').LucideIcon | null;
};

declare module 'react' {
    interface InputHTMLAttributes<T> {
        passwordrules?: string;
    }
}

declare module '@tanstack/react-router' {
    interface StaticDataRouteOption {
        /** The app layout's breadcrumbs, for a page under it. */
        breadcrumbs?: BreadcrumbItem[];
    }
}
