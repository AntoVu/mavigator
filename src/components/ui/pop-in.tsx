import type { ReactNode } from 'react';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';

import { PANEL_SPRING } from '@/components/ui/drag-physics';

// Two layers, one property each: the predefined animations are what Reanimated runs on web.
const FADE_IN = FadeIn.duration(140);
const GROW_IN = ZoomIn.springify()
  .damping(PANEL_SPRING.damping)
  .stiffness(PANEL_SPRING.stiffness)
  .withInitialValues({ transform: [{ scale: 0.92 }] });

/**
 * A floating panel that springs open out of the control that opened it (`origin`, a CSS
 * transform-origin such as 'left bottom'). Closing is instant: Reanimated's web exit animation
 * re-attaches the leaving element absolutely positioned, so it jumped before fading. Reduced motion skips it.
 */
export function PopIn({ origin, children }: { origin: string; children: ReactNode }) {
  return (
    <Animated.View entering={FADE_IN}>
      <Animated.View entering={GROW_IN} style={{ transformOrigin: origin }}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
