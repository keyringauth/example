import {
    defineComponent,
    Fragment,
    h,
    type PropType,
    type VNodeChild,
} from 'vue';
import { ago, fullDate } from '@keyringjs/ui-vue/keyring/format';

/**
 * A row's details, such as where and when, with " · " between them and the
 * empty ones left out. A part is text, or a vnode (an Ago, an Address).
 */
export const Details = defineComponent({
    name: 'Details',
    props: {
        parts: {
            type: Array as PropType<VNodeChild[]>,
            required: true,
        },
    },
    setup(props) {
        return () =>
            h(
                Fragment,
                props.parts
                    .filter(
                        (part) =>
                            part !== null &&
                            part !== undefined &&
                            part !== false &&
                            part !== '',
                    )
                    .flatMap((part, index) =>
                        index > 0 ? [' · ', part] : [part],
                    ) as VNodeChild[],
            );
    },
});

/**
 * How long ago, as "5 minutes ago", in a <time> with the date and time on
 * hover. "Never" without a time.
 */
export const Ago = defineComponent({
    name: 'Ago',
    props: {
        at: { type: String as PropType<string | null>, default: null },
        prefix: { type: String, default: undefined },
    },
    setup(props) {
        return () => {
            if (!props.at) {
                return `${props.prefix ? `${props.prefix} ` : ''}${ago(props.at)}`;
            }

            return h(Fragment, [
                props.prefix ? `${props.prefix} ` : null,
                h(
                    'time',
                    { datetime: props.at, title: fullDate(props.at) },
                    ago(props.at),
                ),
            ]);
        };
    },
});

/** An IP address, on its own, so it can be told from the words beside it. */
export const Address = defineComponent({
    name: 'Address',
    props: {
        ip: { type: String, required: true },
    },
    setup(props) {
        return () => h('span', props.ip);
    },
});
