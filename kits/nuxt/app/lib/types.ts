/** The signed-in user, as /api/me has it. */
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
