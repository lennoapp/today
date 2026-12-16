import type { ReactNode } from 'react';
import { View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

const DISTANCE = 60;
const VELOCITY = 600;

/**
 * Horizontal swipe anywhere in the content area: left = next, right = previous.
 * The left screen edge is left free for opening the menu.
 */
export function SwipeNav({ onPrev, onNext, children }: { onPrev: () => void; onNext: () => void; children: ReactNode }) {
  const pan = usePanGesture({
    activeOffsetX: [-25, 25],
    failOffsetY: [-20, 20],
    hitSlop: { left: -40 },
    runOnJS: true,
    onDeactivate: (e) => {
      if (e.translationX < -DISTANCE || e.velocityX < -VELOCITY) onNext();
      else if (e.translationX > DISTANCE || e.velocityX > VELOCITY) onPrev();
    },
  });
  return (
    <GestureDetector gesture={pan}>
      <View style={{ flex: 1 }}>{children}</View>
    </GestureDetector>
  );
}
