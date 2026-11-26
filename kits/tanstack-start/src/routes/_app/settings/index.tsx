import { createFileRoute, redirect } from '@tanstack/react-router';

/** Laravel's GET /settings is a 404 in headless mode: this is the frontend's. */
export const Route = createFileRoute('/_app/settings/')({
    beforeLoad: () => {
        throw redirect({ to: '/settings/profile' });
    },
});
