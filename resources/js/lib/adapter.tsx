import { Form, Link, router, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import { AdapterProvider, type Adapter } from '@keyringjs/ui-react/adapter';

/**
 * The shared components (sidebar, layouts, Keyring's settings components)
 * link and post through @keyringjs/ui-react/adapter, which is the part of
 * Inertia's API they use. Here it's Inertia's own. The kit's export imports
 * them from @inertiajs/react directly, so this file stays in the monorepo.
 */
const inertia = { Link, Form, usePage, router } as unknown as Adapter;

export function withAdapter(app: ReactNode) {
    return <AdapterProvider value={inertia}>{app}</AdapterProvider>;
}
