import { Fragment, type ReactNode } from 'react';
import { ago, fullDate } from '@keyringjs/ui-react/keyring/format';

/**
 * A row's details, such as where and when, with " · " between them and the
 * empty ones left out.
 */
export function Details({ parts }: { parts: ReactNode[] }) {
    return parts
        .filter(
            (part) =>
                part !== null &&
                part !== undefined &&
                part !== false &&
                part !== '',
        )
        .map((part, index) => (
            <Fragment key={index}>
                {index > 0 && ' · '}
                {part}
            </Fragment>
        ));
}

/**
 * How long ago, as "5 minutes ago", in a <time> with the date and time on
 * hover. "Never" without a time.
 */
export function Ago({ at, prefix }: { at: string | null; prefix?: string }) {
    if (!at) {
        return `${prefix ? `${prefix} ` : ''}${ago(at)}`;
    }

    return (
        <>
            {prefix && `${prefix} `}
            <time dateTime={at} title={fullDate(at)}>
                {ago(at)}
            </time>
        </>
    );
}

/** An IP address, on its own, so it can be told from the words beside it. */
export function Address({ ip }: { ip: string }) {
    return <span>{ip}</span>;
}
