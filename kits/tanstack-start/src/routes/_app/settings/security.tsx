import { createFileRoute } from '@tanstack/react-router';
import Heading from '@keyringjs/ui-react/components/heading';
import StatusMessage from '@keyringjs/ui-react/components/status-message';
import { follow } from '@/keyring/navigate';
import { useNotice } from '@/keyring/notices';
import { laravelGet } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * A stub until the settings pages are built: it checks with Laravel that
 * this user may see the page (GET /settings/security, which needs a recent
 * verification), and shows its heading, with why a hold sent the user
 * here (enroll-first or change-password), when one did.
 */
export const Route = createFileRoute('/_app/settings/security')({
    loader: async ({ location }) => {
        await follow(await laravelGet('/settings/security'), location.href);
    },
    head: ({ match }) => ({
        meta: [{ title: title('Security settings', match.context) }],
    }),
    component: Security,
});

function Security() {
    const notice = useNotice();

    return (
        <>
            {notice && <StatusMessage>{notice.message}</StatusMessage>}
            <Heading
                variant="small"
                title="Security"
                description="Coming soon."
            />
        </>
    );
}
