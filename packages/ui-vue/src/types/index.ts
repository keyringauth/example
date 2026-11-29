import type { Component } from 'vue';
import type { Href } from '@keyringjs/ui-vue/adapter';

/**
 * The types the shared app components use, as an Inertia Vue app has them
 * in resources/js/types.
 */

export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    created_at: string;
    updated_at: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User;
};

export type BreadcrumbItem = {
    title: string;
    href: Href;
};

export type NavItem = {
    title: string;
    href: Href;
    icon?: Component | null;
    isActive?: boolean;
};

export type AppVariant = 'header' | 'sidebar';
