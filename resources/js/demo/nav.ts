import { Folder, FolderGit2 } from 'lucide-react';
import type { NavItem } from '@/types';

const repository = 'https://github.com/keyringphp/example';

/** The link to this repository, at the top of the header's right-hand links. */
export const headerLinks: NavItem[] = [
    { title: 'Repository', href: repository, icon: Folder },
];

/** The same, at the top of the sidebar's footer links. */
export const sidebarLinks: NavItem[] = [
    { title: 'Repository', href: repository, icon: FolderGit2 },
];
