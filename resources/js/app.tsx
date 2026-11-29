import { createInertiaApp } from '@inertiajs/react';
import { Toaster } from '@/components/ui/sonner';
import { resolveDemoPage } from '@/demo/pages'; // @monorepo-only
import { withAdapter } from '@/lib/adapter'; // @monorepo-only
import { TooltipProvider } from '@keyringjs/ui-react/tooltip';
import { initializeTheme } from '@keyringjs/ui-react/hooks/use-appearance';
import { pageLayout } from '@/layouts/page-layout';

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

void createInertiaApp({
    resolve: resolveDemoPage, // @monorepo-only (the demo's welcome page and dashboard)
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: pageLayout,
    strictMode: true,
    withApp(app) {
        app = withAdapter(app); // @monorepo-only (the shared components' Link, Form and router: Inertia's)
        return (
            <TooltipProvider delayDuration={0}>
                {app}
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
