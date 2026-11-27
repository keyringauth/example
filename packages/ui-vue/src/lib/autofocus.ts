/**
 * Focus a field that asks for it (`autofocus`), as React's autoFocus does,
 * also when it appears after the page has loaded, unless the user is
 * already typing in another field.
 *
 * A page the server rendered can be typed in before Vue takes it over: the
 * browser has focused the field itself (the autofocus attribute), and the
 * user may have typed in it and tabbed on, say from the email to the
 * password. Focusing it again as Vue mounts would send the rest of the
 * password into the email field.
 */
export function focusUnlessTyping(field: HTMLElement | null | undefined): void {
    const active = document.activeElement;

    if (field && (active === field || !takesTyping(active))) {
        field.focus();
    }
}

/** Input types that hold no text to type. */
const notTyped = new Set([
    'button',
    'checkbox',
    'color',
    'file',
    'hidden',
    'image',
    'radio',
    'range',
    'reset',
    'submit',
]);

/** Whether the focused element is a field someone types in. */
function takesTyping(element: Element | null): boolean {
    if (element instanceof HTMLInputElement) {
        return !notTyped.has(element.type);
    }

    return (
        element instanceof HTMLTextAreaElement ||
        element instanceof HTMLSelectElement ||
        (element instanceof HTMLElement && element.isContentEditable)
    );
}
