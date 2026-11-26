import { createFileRoute } from '@tanstack/react-router';
import ChallengePage from '@/keyring/challenge-page';
import { title } from '@/lib/title';

/**
 * Step-up: a 423 from any request comes here with ?redirect= set to the
 * page it came from, and confirming goes back there.
 */
export const Route = createFileRoute('/confirm')({
    head: () => ({ meta: [{ title: title('Confirm it’s you') }] }),
    component: () => <ChallengePage purpose="confirm" />,
});
