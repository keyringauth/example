import { createFileRoute } from '@tanstack/react-router';
import Heading from '@keyringjs/ui-react/components/heading';
import { follow } from '@/keyring/navigate';
import { laravelGet } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * A stub until the settings pages are built: it checks with Laravel that
 * this user may see the page (GET /settings/profile), and shows its heading.
 */
export const Route = createFileRoute('/_app/settings/profile')({
    loader: async ({ location }) => {
        await follow(await laravelGet('/settings/profile'), location.href);
    },
    head: ({ match }) => ({
        meta: [{ title: title('Profile settings', match.context) }],
    }),
    component: () => (
        <Heading variant="small" title="Profile" description="Coming soon." />
    ),
});
