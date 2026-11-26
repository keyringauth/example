import { Link } from '@tanstack/react-router';
import { LogOut, Settings } from 'lucide-react';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@keyringjs/ui-react/dropdown-menu';
import { UserInfo } from '@keyringjs/ui-react/components/user-info';
import { useMobileNavigation } from '@keyringjs/ui-react/hooks/use-mobile-navigation';
import type { User } from '@/lib/types';

type Props = {
    user: User;
    /** NavUser's, which outlives this menu, to show a failure. */
    onSignOut: () => Promise<void>;
};

export function UserMenuContent({ user, onSignOut }: Props) {
    const cleanup = useMobileNavigation();

    const handleLogout = () => {
        cleanup();
        void onSignOut();
    };

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <UserInfo user={user} showEmail={true} />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                <DropdownMenuItem asChild>
                    <Link
                        className="block w-full cursor-pointer"
                        to="/settings/profile"
                        onClick={cleanup}
                    >
                        <Settings className="mr-2" />
                        Settings
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <button
                    type="button"
                    className="block w-full cursor-pointer"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2" />
                    Log out
                </button>
            </DropdownMenuItem>
        </>
    );
}
