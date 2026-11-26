import { createLink, type LinkComponent } from '@tanstack/react-router';
import type { AnchorHTMLAttributes, Ref } from 'react';
import { cn } from '@keyringjs/ui-react/utils';

function Anchor({
    className,
    ref,
    ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
    ref?: Ref<HTMLAnchorElement>;
}) {
    return (
        <a
            ref={ref}
            className={cn(
                'text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500',
                className,
            )}
            {...props}
        />
    );
}

const CreatedLink = createLink(Anchor);

/** The Inertia app's TextLink, as a TanStack Router link. */
const TextLink: LinkComponent<typeof Anchor> = (props) => (
    <CreatedLink preload={false} {...props} />
);

export default TextLink;
