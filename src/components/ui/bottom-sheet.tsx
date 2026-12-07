import { useEffect, useState, type ReactNode } from 'react';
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
import { Icon } from '@/components/ui/icon';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useWideLayout } from '@/hooks/use-wide-layout';
import { HOVER_FILL } from '@/components/ui/ripple';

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
          <ThemedView type="background" style={[styles.sheet, wide && styles.dialog]}>
            <GestureDetector gesture={drag}>
              <View>
                {wide ? null : <View style={[styles.handle, { backgroundColor: theme.textSecondary }]} />}
                <View style={styles.header}>
                  <ThemedText type="subtitle">{title}</ThemedText>
                  <Pressable
                    {...HOVER_FILL}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    hitSlop={12}
                    style={styles.closeButton}
                    onPress={onClose}>
                    <Icon name="close" color={theme.textSecondary} size={22} />
                  </Pressable>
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
          </ThemedView>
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
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '90%',
  },
  // Wide window: a dialog in the middle instead of a sheet along the bottom.
  dialogContainer: { maxWidth: 560, maxHeight: '85%' },
  dialog: { borderRadius: 20 },
  dragged: { maxHeight: '100%' },
  // The grabber: says the sheet can be dragged.
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, opacity: 0.4, marginBottom: Spacing.two },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: Spacing.two,
    maxHeight: '100%',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.two,
  },
  // 40 px and a larger ✕: the old 28 px one was hard to hit. Negative margin keeps the header's height.
  closeButton: {
    borderRadius: 20,
    minWidth: 40,
    minHeight: 40,
    marginVertical: -Spacing.one - 2,
    marginRight: -Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
});
