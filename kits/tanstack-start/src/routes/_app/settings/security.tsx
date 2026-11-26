import { createFileRoute } from '@tanstack/react-router';
import Heading from '@keyringjs/ui-react/components/heading';
import { follow } from '@/keyring/navigate';
import { laravelGet } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * A stub until the settings pages are built: it checks with Laravel that
 * this user may see the page (GET /settings/security), and shows its heading.
 */
export const Route = createFileRoute('/_app/settings/security')({
    loader: async ({ location }) => {
        await follow(await laravelGet('/settings/security'), location.href);
    },
    head: () => ({ meta: [{ title: title('Security settings') }] }),
    component: () => (
        <Heading variant="small" title="Security" description="Coming soon." />
    ),
});
