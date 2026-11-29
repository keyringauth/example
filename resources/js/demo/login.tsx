import TextLink from '@keyringjs/ui-react/components/text-link';
import DemoLocationPicker from '@/demo/location-picker';
import { home } from '@/routes';

/**
 * What the demo adds under the login form: where its accounts are, and the
 * location picker (with KEYRING_LOCATOR=demo).
 */
export default function DemoLogin() {
    // Left out of the browser tests' build, like the rest of the demo.
    if (import.meta.env.VITE_DEMO === 'false') {
        return null;
    }

    return (
        <>
            <p className="mt-6 border-t pt-5 text-center text-[13px] text-muted-foreground">
                Trying the demo? The accounts are on the{' '}
                <TextLink href={home()}>home page</TextLink>.
            </p>

            <DemoLocationPicker />
        </>
    );
}
