import { createFileRoute } from '@tanstack/react-router';
import Heading from '@keyringjs/ui-react/components/heading';
import { follow } from '@/keyring/navigate';
import { laravelGet } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * A stub until the settings pages are built: it checks with Laravel that
 * this user may see the page (GET /settings/appearance), and shows its heading.
 */
export const Route = createFileRoute('/_app/settings/appearance')({
    loader: async ({ location }) => {
        await follow(await laravelGet('/settings/appearance'), location.href);
    },
    head: ({ match }) => ({
        meta: [{ title: title('Appearance settings', match.context) }],
    }),
    component: () => (
        <Heading
            variant="small"
            title="Appearance"
            description="Coming soon."
        />
    ),
});
