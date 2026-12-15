import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

/** How long Pista takes to run along the menu bar and dive. Page poses wait for it, so there is only ever one Pista. */
export const RUN = 820;

/** 0 while hidden, 1 once in place. Replays each time its tab is opened. */
export function useArrive(wait = RUN) {
  const still = useReducedMotion();
  const here = useSharedValue(still ? 1 : 0);
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      here.value = 0;
      here.value = withDelay(wait, withSpring(1, { damping: 19, stiffness: 120 }));
      return () => {
        here.value = 0;
      };
    }, [here, still, wait]),
  );
  return here;
}
