/**
 * Web press and hover feedback, drawn by +html.tsx's CSS (desktop hover only with a mouse or trackpad).
 * Spread exactly one of these onto a Pressable; each sets the whole `dataSet`, so two would overwrite.
 * react-native-web turns `dataSet` into data-* attributes; native ignores it. Untagged pressables
 * get only the pointer cursor, so a forgotten tag never draws a stray box.
 */
// RN's Pressable types don't list dataSet, so these go in as untyped spreads.

/** An action button (Add Class, Send report, a Settings row): sinks and darkens on press, shaded on hover. */
export const RIPPLE = { dataSet: { ripple: 'on', hover: 'fill' } } as object;
/** Anything whose visible shape is the button (chips, list rows, toggles): shaded on hover. */
export const HOVER_FILL = { dataSet: { hover: 'fill' } } as object;
/** A text-only button or link (Got it, Edit, Import from MyMav): underlined on hover, no box. */
export const HOVER_TEXT = { dataSet: { hover: 'text' } } as object;
/** A grab area inside a larger surface (a drawer's summary): its handle (GRAB_HANDLE) darkens on hover. */
export const HOVER_GRAB = { dataSet: { hover: 'grab' } } as object;
export const GRAB_HANDLE = { dataSet: { grabHandle: 'on' } } as object;

/**
 * Eases a control's own change of state (a switch's knob, a segment's thumb) on the website, where CSS runs it
 * off the main thread; native changes at once. Reduced motion turns it off (+html.tsx).
 */
export const EASE_CHANGE = { dataSet: { ease: 'on' } } as object;
/** A pill with a text field in it: the pill shows the focus ring, not the field. */
export const FIELD_PILL = { dataSet: { field: 'on' } } as object;
