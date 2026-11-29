import { useState } from 'react';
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
import { Input } from '@keyringjs/ui-react/input';
import { Label } from '@keyringjs/ui-react/label';
import { Spinner } from '@keyringjs/ui-react/spinner';

/** The factor being added, how it reads, and what Keyring said last. */
export type PasswordToAdd = {
    factor: string;
    /** As it reads after "add", such as "a passkey". */
    label: string;
    error?: string;
} | null;

/**
 * Asks for the current password before adding a second factor, while the
 * account has none it has had a while. Keyring takes it when the adding
 * begins, so someone who got into the session can't add a factor of
 * their own that the owner would then be asked for.
 */
export default function PasswordToAddDialog({
    asking,
    processing,
    onSubmit,
    onCancel,
}: {
    asking: PasswordToAdd;
    processing: boolean;
    onSubmit: (password: string) => void;
    onCancel: () => void;
}) {
    return (
        <Dialog
            open={asking !== null}
            onOpenChange={(open) => !open && onCancel()}
        >
            <DialogContent>
                {/* Its own component, so what was typed goes when it closes. */}
                <PasswordForm
                    asking={asking}
                    processing={processing}
                    onSubmit={onSubmit}
                    onCancel={onCancel}
                />
            </DialogContent>
        </Dialog>
    );
}

function PasswordForm({
    asking,
    processing,
    onSubmit,
    onCancel,
}: {
    asking: PasswordToAdd;
    processing: boolean;
    onSubmit: (password: string) => void;
    onCancel: () => void;
}) {
    const [password, setPassword] = useState('');

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                onSubmit(password);
            }}
        >
            <DialogHeader>
                <DialogTitle>Enter your password</DialogTitle>
                <DialogDescription>
                    Enter your password to add {asking?.label}. Until you’ve had
                    a second factor for a week, adding one takes it, so no one
                    else who gets into this session can add their own.
                </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
                <Label htmlFor="password-to-add">Password</Label>
                <Input
                    id="password-to-add"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    aria-invalid={asking?.error ? true : undefined}
                    autoFocus
                />
                <InputError message={asking?.error} />
            </div>
            <DialogFooter>
                <Button type="button" variant="outline" onClick={onCancel}>
                    Cancel
                </Button>
                <Button type="submit" disabled={processing || password === ''}>
                    {processing && <Spinner />}
                    Continue
                </Button>
            </DialogFooter>
        </form>
    );
}
