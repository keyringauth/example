import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from '@keyringjs/ui-react/avatar';
import { useInitials } from '@keyringjs/ui-react/hooks/use-initials';
/** What's shown of a user: any user type with these will do. */
type User = {
    name: string;
    email: string;
    avatar?: string;
};

export function UserInfo({
    user,
    showEmail = false,
}: {
    user: User;
    showEmail?: boolean;
}) {
    const getInitials = useInitials();

    return (
        <>
            <Avatar className="size-7 overflow-hidden rounded-full shadow-raised">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback className="rounded-full bg-linear-to-b from-accent-0 to-accent-50 text-[11px] font-medium text-accent-800 dark:from-deep-gray-700 dark:to-deep-gray-800 dark:text-gray-200">
                    {getInitials(user.name)}
                </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{user.name}</span>
                {showEmail && (
                    <span className="truncate text-xs text-muted-foreground">
                        {user.email}
                    </span>
                )}
            </div>
        </>
    );
}
