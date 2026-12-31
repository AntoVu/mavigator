import { useEffect } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Radius, Spacing } from '@/constants/theme';
import { useEscape } from '@/hooks/use-escape';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { useStore } from '@/state/create-store';
import { dialogStore, toastStore } from '@/state/feedback';

const DIALOG_IN = ZoomIn.springify().damping(18).stiffness(220).withInitialValues({ transform: [{ scale: 0.94 }] });
/** Long enough to read and to reach Undo. */
const TOAST_MS = 6000;

/** Draws the app's dialogs and toasts over everything. Mounted once in _layout.tsx. */
export function Feedback() {
  return (
    <>
      <DialogHost />
      <ToastHost />
    </>
  );
}

function DialogHost() {
  const dialog = useStore(dialogStore);
  const theme = useTheme();
  // Registered like everything else Esc closes, so it goes before the sheet under it.
  useEscape(!!dialog, () => dialog?.answer(false));
  if (!dialog) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => dialog.answer(false)}>
      <View style={styles.scrim}>
        <Animated.View entering={DIALOG_IN} style={[styles.dialog, { backgroundColor: theme.surface }]}>
          <View tabIndex={-1} accessibilityLabel={dialog.title} style={styles.words}>
            <ThemedText type="heading">{dialog.title}</ThemedText>
            <ThemedText themeColor="textSecondary">{dialog.message}</ThemedText>
          </View>
          <View style={styles.buttons}>
            {dialog.cancelLabel ? (
              <Button kind="secondary" label={dialog.cancelLabel} onPress={() => dialog.answer(false)} style={styles.grow} />
            ) : null}
            <Button kind={dialog.danger ? 'danger' : 'primary'} label={dialog.confirmLabel} onPress={() => dialog.answer(true)} style={styles.grow} />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

function ToastHost() {
  const toast = useStore(toastStore);
  const theme = useTheme();
  const wide = useWideLayout();
  const { bottom } = useSafeAreaInsets();
  const id = toast?.id;
  useEffect(() => {
    if (id === undefined) return;
    const leave = setTimeout(() => toastStore.set(null), TOAST_MS);
    return () => clearTimeout(leave);
  }, [id]);
  if (!toast) return null;
  // Above the phone's tab bar; at the bottom middle of a wide window.
  return (
    <View pointerEvents="box-none" style={[styles.toastArea, { bottom: wide ? Spacing.four : bottom + 72 }]}>
      <Animated.View key={toast.id} entering={FadeIn.duration(180)} accessibilityRole="alert" style={[styles.toast, { backgroundColor: theme.text }]}>
        <ThemedText type="small" style={[styles.toastText, { color: theme.background }]}>
          {toast.text}
        </ThemedText>
        {toast.action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => {
              toast.action!.onPress();
              toastStore.set(null);
            }}>
            <ThemedText type="smallBold" style={[styles.toastAction, { color: theme.background }]}>
              {toast.action.label}
            </ThemedText>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four, backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  dialog: { width: '100%', maxWidth: 380, borderRadius: Radius.panel, padding: Spacing.four, gap: Spacing.four },
  words: { gap: Spacing.two },
  buttons: { flexDirection: 'row', gap: Spacing.two },
  grow: { flexGrow: 1, flexBasis: 0 },
  toastArea: { position: 'absolute', left: Spacing.three, right: Spacing.three, alignItems: 'center', zIndex: 2000 },
  toast: {
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three - 4,
    borderRadius: Radius.control,
    boxShadow: '0 4px 16px rgba(0, 0, 0, 0.2)',
  },
  toastText: { flexShrink: 1 },
  toastAction: { textDecorationLine: 'underline' },
});
