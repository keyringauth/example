import { router } from '@keyringjs/ui-react/adapter';
import { Laptop } from 'lucide-react';
import {
    Address,
    Ago,
    Details,
} from '@keyringjs/ui-react/components/keyring/details';
import RowIcon from '@keyringjs/ui-react/components/keyring/row-icon';
import { Badge } from '@keyringjs/ui-react/badge';
import { Button } from '@keyringjs/ui-react/button';
import {
    InsetCardDescription,
    InsetCardList,
    InsetCardTitle,
} from '@keyringjs/ui-react/inset-card';
import { type Place, place } from '@keyringjs/ui-react/keyring/format';

export type DeviceRow = {
    id: string;
    name: string | null;
    description: string;
    ip: string | null;
    /** Empty until the app has a locator (KEYRING_LOCATOR). */
    location: Place;
    lastActiveAt: string | null;
    trusted: boolean;
    current: boolean;
    sessions: number;
};

/**
 * Browsers that have signed in to the account. These are plain Inertia
 * visits to Keyring's routes, which flash a status and come back here.
 */
export default function Devices({ devices }: { devices: DeviceRow[] }) {
    return (
        <div className="flex flex-col gap-1">
            <div className="px-3 pt-2 pb-1">
                <InsetCardTitle as="h3">Devices</InsetCardTitle>
                <InsetCardDescription>
                    Browsers that have signed in. Signing one out ends every
                    session on it.
                </InsetCardDescription>
            </div>

            <InsetCardList>
                {devices.map((device) => (
                    <li
                        key={device.id}
                        className="flex items-center gap-3 px-4 py-3"
                    >
                        <RowIcon icon={Laptop} />
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium">
                                <span className="truncate">
                                    {device.name ?? device.description}
                                </span>
                                {device.current && <Badge>This device</Badge>}
                                {device.trusted && (
                                    <Badge variant="success">Trusted</Badge>
                                )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                <Details
                                    parts={[
                                        place(device.location),
                                        device.ip && <Address ip={device.ip} />,
                                        <Ago
                                            prefix="active"
                                            at={device.lastActiveAt}
                                        />,
                                    ]}
                                />
                            </p>
                        </div>
                        {!device.current && (
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() =>
                                    router.delete(
                                        `/user/devices/${device.id}`,
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                Sign out
                            </Button>
                        )}
                    </li>
                ))}
            </InsetCardList>
        </div>
    );
}
