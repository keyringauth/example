import { createFileRoute } from '@tanstack/react-router';
import ChallengePage from '@/keyring/challenge-page';
import { title } from '@/lib/title';

export const Route = createFileRoute('/login/challenge')({
    head: ({ match }) => ({
        meta: [{ title: title('Verify it’s you', match.context) }],
    }),
    component: () => <ChallengePage purpose="login" />,
});
