import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

/** What Esc can close, in the order it opened. */
const open: (() => void)[] = [];

// Heard on the way down (capture): react-native-web's text fields stop key events from bubbling up.
function onKey(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented || !open.length) return;
  event.preventDefault();
  open[open.length - 1]();
}

/** While `active`, Esc runs `onEscape`, unless something opened after it: one press closes one thing. Website only. */
export function useEscape(active: boolean, onEscape: () => void) {
  const latest = useRef(onEscape);
  useEffect(() => {
    latest.current = onEscape;
  });
  useEffect(() => {
    if (!active || Platform.OS !== 'web') return;
    const close = () => latest.current();
    if (!open.length) document.addEventListener('keydown', onKey, true);
    open.push(close);
    return () => {
      open.splice(open.indexOf(close), 1);
      if (!open.length) document.removeEventListener('keydown', onKey, true);
    };
  }, [active]);
}
