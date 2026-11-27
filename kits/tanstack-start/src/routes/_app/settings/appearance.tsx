import { createFileRoute } from '@tanstack/react-router';
import AppearanceTabs from '@keyringjs/ui-react/components/appearance-tabs';
import {
    InsetCard,
    InsetCardBody,
    InsetCardDescription,
    InsetCardHeader,
    InsetCardTitle,
} from '@keyringjs/ui-react/inset-card';
import { follow } from '@/keyring/navigate';
import { laravelGet } from '@/lib/laravel';
import { title } from '@/lib/title';

/**
 * Settings → Appearance, the Inertia app's page. The theme is kept in the
 * browser, so GET /settings/appearance has no props: it's only where
 * Laravel says whether this user may see the page.
 */
export const Route = createFileRoute('/_app/settings/appearance')({
    loader: async ({ context, location }) => {
        await follow(
            await laravelGet('/settings/appearance'),
            location.href,
            context.me.shared.auth.user?.id,
        );
    },
    head: ({ match }) => ({
        meta: [{ title: title('Appearance settings', match.context) }],
    }),
    staticData: {
        breadcrumbs: [
            { title: 'Appearance settings', href: '/settings/appearance' },
        ],
    },
    component: Appearance,
});

function Appearance() {
    return (
        <>
            <h1 className="sr-only">Appearance settings</h1>

            <InsetCard aria-labelledby="appearance">
                <InsetCardHeader>
                    <div>
                        <InsetCardTitle id="appearance">
                            Appearance settings
                        </InsetCardTitle>
                        <InsetCardDescription>
                            Update the appearance settings for your account
                        </InsetCardDescription>
                    </div>
                </InsetCardHeader>
                <InsetCardBody className="p-4">
                    <AppearanceTabs />
                </InsetCardBody>
            </InsetCard>
        </>
    );
}
