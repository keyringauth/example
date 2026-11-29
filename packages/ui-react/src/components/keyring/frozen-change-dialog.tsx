import { isAbort, supportsWebAuthn } from '@keyringjs/keyring/react';
import { useState } from 'react';
import CodeInput from '@keyringjs/ui-react/components/code-input';
import InputError from '@keyringjs/ui-react/components/input-error';
import { Button } from '@keyringjs/ui-react/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@keyringjs/ui-react/dialog';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';
import { report } from '@keyringjs/ui-react/keyring/actions';
import {
    fieldError,
    type FrozenChange,
    keyFactors,
    type Proof,
    proveWithKey,
} from '@keyringjs/ui-react/keyring/changes';
import { fullDate } from '@keyringjs/ui-react/keyring/format';

const keyLabels: Record<string, string> = {
    passkey: 'Use a passkey',
    'security-key': 'Use a security key',
};

/**
 * Says why Keyring refused a change to a sign-in method while the
 * account's sign-in methods are frozen, and until when. When a passkey or
 * security key the account has had a while can make it now (or, where the
 * app allows it, an authenticator app), it offers that, and makes the
 * change again with the proof.
 */
export default function FrozenChangeDialog({
    frozen,
    onClose,
}: {
    frozen: FrozenChange | null;
    onClose: () => void;
}) {
    return (
        <Dialog
            open={frozen !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent>
                {/* Its own component, so a code typed goes when it closes. */}
                {frozen && (
                    <FrozenChangeBody frozen={frozen} onClose={onClose} />
                )}
            </DialogContent>
        </Dialog>
    );
}

function FrozenChangeBody({
    frozen,
    onClose,
}: {
    frozen: FrozenChange;
    onClose: () => void;
}) {
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [processing, setProcessing] = useState(false);
    const { refused, change } = frozen;
    const keys = supportsWebAuthn()
        ? keyFactors.filter((factor) => refused.skip.includes(factor))
        : [];
    const totp = refused.skip.includes('totp');

    async function prove(proof: () => Promise<Proof>) {
        setProcessing(true);
        setError(null);

        try {
            await frozen.retry(await proof());
            onClose();
        } catch (failed) {
            const message = fieldError(failed, 'proof');

            if (message !== null) {
                setError(message);
            } else if (!isAbort(failed)) {
                onClose();
                report(failed);
            }
        } finally {
            setProcessing(false);
        }
    }

    return (
        <>
            <DialogHeader>
                <DialogTitle>This change is on hold</DialogTitle>
                <DialogDescription>{refused.message}</DialogDescription>
            </DialogHeader>

            <p className="text-sm text-muted-foreground">
                You can make it from{' '}
                <time dateTime={refused.until}>{fullDate(refused.until)}</time>
                {keys.length > 0 || totp
                    ? ', or now with a sign-in method you’ve had longer.'
                    : '.'}
            </p>

            {totp && (
                <form
                    id="frozen-proof"
                    className="grid gap-2"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void prove(async () => ({ factor: 'totp', code }));
                    }}
                >
                    <Label htmlFor="frozen-proof-code">
                        Code from your authenticator app
                    </Label>
                    <CodeInput
                        id="frozen-proof-code"
                        length={6}
                        value={code}
                        onChange={setCode}
                        invalid={error !== null}
                        className="mt-1"
                    />
                </form>
            )}

            <InputError message={error ?? undefined} />

            <DialogFooter>
                {/* Cancel beside a way to make it now, OK when there's only the wait. */}
                <Button type="button" variant="outline" onClick={onClose}>
                    {keys.length > 0 || totp ? 'Cancel' : 'OK'}
                </Button>
                {keys.map((factor) => (
                    <Button
                        key={factor}
                        type="button"
                        variant={totp ? 'outline' : 'default'}
                        disabled={processing}
                        onClick={() =>
                            void prove(() => proveWithKey(factor, change))
                        }
                    >
                        {processing && !totp && <Spinner />}
                        {keyLabels[factor]}
                    </Button>
                ))}
                {totp && (
                    <Button
                        type="submit"
                        form="frozen-proof"
                        disabled={processing || code.length !== 6}
                    >
                        {processing && <Spinner />}
                        Confirm
                    </Button>
                )}
            </DialogFooter>
        </>
    );
}
