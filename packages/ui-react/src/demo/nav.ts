import { Folder, FolderGit2 } from 'lucide-react';
import type { NavItem } from '@keyringjs/ui-react/types';

const repository = 'https://github.com/keyringphp/example';

/**
 * Off in the browser tests' build (VITE_DEMO=false), so every kit shows the
 * same pages there.
 */
const enabled = import.meta.env.VITE_DEMO !== 'false';

/** The link to this repository, at the top of the header's right-hand links. */
export const headerLinks: NavItem[] = enabled
    ? [{ title: 'Repository', href: repository, icon: Folder }]
    : [];

/** The same, at the top of the sidebar's footer links. */
export const sidebarLinks: NavItem[] = enabled
    ? [{ title: 'Repository', href: repository, icon: FolderGit2 }]
    : [];
