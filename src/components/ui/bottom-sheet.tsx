import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  ZoomIn,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { DISMISS_SPRING, flickCloses, rubberband, SNAP_BACK_SPRING, useDragVelocity } from '@/components/ui/drag-physics';
import { IconButton } from '@/components/ui/button';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useEscape } from '@/hooks/use-escape';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';

const AnimatedSafeArea = Animated.createAnimatedComponent(SafeAreaView);

// Opening: a sheet springs up from the bottom, a wide window's dialog springs in from slightly smaller.
// Reanimated skips the motion when the device asks for reduced motion.
const SHEET_IN = SlideInDown.springify().damping(20).stiffness(180);
const DIALOG_IN = ZoomIn.springify().damping(18).stiffness(220).withInitialValues({ transform: [{ scale: 0.94 }] });

type BottomSheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

// The app's pull-up sheet: tap the dimmed backdrop or ✕, or drag it down by its top, to close. Used by
// the Schedule tab's Add Class and the Parking tab's permit picker so both feel the same. Rendered
// in-tree rather than in a Modal, so it can sit over a tab screen without fighting the native tab bar.
export function BottomSheet(props: BottomSheetProps) {
  // Mounted only while open, so each opening starts with the drag at rest.
  return props.visible ? <OpenSheet {...props} /> : null;
}

function OpenSheet({ title, onClose, children }: BottomSheetProps) {
  const wide = useWideLayout();
  const theme = useTheme();
  // Android doesn't inset a ScrollView for the keyboard; iOS does it itself via
  // automaticallyAdjustKeyboardInsets below.
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', (e) =>
      setKeyboardHeight(e.endCoordinates.height)
    );
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEscape(true, onClose);
  // Web: a keyboard or screen reader starts inside the sheet, and goes back to the button that opened it.
  const sheet = useRef<View>(null);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const opener = document.activeElement as HTMLElement | null;
    (sheet.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    return () => opener?.focus({ preventScroll: true });
  }, []);

  // Dragging the top follows the finger down (resisting upward); a flick is judged by where it
  // would land. A wide window's dialog doesn't drag.
  const dragY = useSharedValue(0);
  const height = useSharedValue(400);
  const speed = useDragVelocity();
  const dragStyle = useAnimatedStyle(() => ({ transform: [{ translateY: dragY.get() }] }));
  const drag = Gesture.Pan()
    .enabled(!wide)
    .activeOffsetY([-10, 10])
    .onStart(() => speed.start())
    .failOffsetX([-20, 20])
    .onUpdate((event) => {
      const y = event.translationY;
      dragY.set(y >= 0 ? y : rubberband(y, height.get()));
      speed.sample(event.translationY);
    })
    .onEnd((event) => {
      const velocity = speed.release();
      if (flickCloses(event.translationY, velocity, Math.min(140, height.get() / 3))) {
        dragY.set(
          withSpring(height.get(), { ...DISMISS_SPRING, velocity }, (done) => {
            if (done) scheduleOnRN(onClose);
          })
        );
      } else {
        dragY.set(withSpring(0, { ...SNAP_BACK_SPRING, velocity }));
      }
    });

  return (
    // Closing fades the whole thing out.
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(160)} style={[styles.overlay, wide && styles.overlayWide]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close modal"
        style={styles.backdrop}
        onPress={onClose}
      />
      <AnimatedSafeArea
        entering={wide ? DIALOG_IN : SHEET_IN}
        style={[styles.sheetContainer, wide && styles.dialogContainer]}
        edges={['bottom']}>
        <Animated.View style={[styles.dragged, dragStyle]} onLayout={(e) => height.set(e.nativeEvent.layout.height)}>
          <View
            ref={sheet}
            tabIndex={-1}
            role="dialog"
            aria-modal
            accessibilityLabel={title}
            style={[styles.sheet, wide && styles.dialog, { backgroundColor: theme.background }]}>
            <GestureDetector gesture={drag}>
              <View>
                {wide ? null : <View testID="sheet-handle" style={[styles.handle, { backgroundColor: theme.textSecondary }]} />}
                <View style={styles.header}>
                  <ThemedText type="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
                    {title}
                  </ThemedText>
                  <IconButton icon="close" label="Close" kind="filled" size={32} onPress={onClose} />
                </View>
              </View>
            </GestureDetector>
            <ScrollView
              showsVerticalScrollIndicator={false}
              automaticallyAdjustKeyboardInsets
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Spacing.five + keyboardHeight },
              ]}>
              {children}
            </ScrollView>
          </View>
        </Animated.View>
      </AnimatedSafeArea>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 1000,
    justifyContent: 'flex-end',
  },
  overlayWide: { justifyContent: 'center', alignItems: 'center' },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '90%',
  },
  // Wide window: a dialog in the middle instead of a sheet along the bottom.
  dialogContainer: { maxWidth: 560, maxHeight: '85%' },
  dialog: { borderRadius: Radius.panel, paddingTop: Spacing.three },
  dragged: { maxHeight: '100%' },
  // The grabber: says the sheet can be dragged.
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, opacity: 0.4, marginBottom: Spacing.two },
  sheet: {
    borderTopLeftRadius: Radius.panel,
    borderTopRightRadius: Radius.panel,
    paddingTop: Spacing.two,
    maxHeight: '100%',
    boxShadow: '0 -2px 24px rgba(0, 0, 0, 0.18)',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    minHeight: 40,
    paddingHorizontal: Spacing.three + 4,
    paddingBottom: Spacing.two,
  },
  title: { flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
});
