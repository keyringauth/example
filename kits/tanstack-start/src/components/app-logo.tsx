import AppLogoMark from '@keyringjs/ui-react/components/app-logo-mark';
import { useShared } from '@/lib/shared';

export default function AppLogo() {
    const { name } = useShared();

    return (
        <>
            <AppLogoMark className="size-7 rounded-md" />
            <div className="ml-0.5 grid flex-1 text-left text-sm">
                <span className="truncate leading-tight font-medium text-foreground">
                    {name}
                </span>
            </div>
        </>
    );
}
