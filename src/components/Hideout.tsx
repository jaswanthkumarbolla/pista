import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { scheduleOnRN } from 'react-native-worklets';

import type { SkinName } from '../theme';
import { useArrive } from './arrive';
import { Pet, type PetMood } from './Pet';

type Spot = { right: number; flip?: boolean };

/**
 * Pista peeping over an edge. Draw this before whatever he hides behind. Tap him and he ducks,
 * then pops up somewhere else along the same edge.
 */
export function Hideout({ size, skin, spots, show, look, mood, lick }: { size: number; skin: SkinName; spots: Spot[]; /** How much of him shows above the edge, 0 to 1. */ show: number; look?: 'ahead' | 'up' | 'down'; mood?: PetMood; lick?: number }) {
  const here = useArrive();
  const still = useReducedMotion();
  const duck = useSharedValue(0);
  const [at, setAt] = useState(0);
  const tall = (size * 250) / 320;
  const move = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - here.value + duck.value) * tall * show }] }));
  const hide = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    const next = (at + 1) % spots.length;
    if (still) return setAt(next);
    duck.value = withSequence(
      withTiming(1.05, { duration: 170 }, (done) => {
        if (done) scheduleOnRN(setAt, next);
      }),
      withDelay(420, withSpring(0, { damping: 11, stiffness: 150 })),
    );
  };
  const spot = spots[at];
  return (
    <View style={{ position: 'absolute', right: spot.right, bottom: 0, width: size, height: tall * show, overflow: 'visible' }}>
      <Animated.View style={[{ position: 'absolute', top: 0 }, move]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Play hide and seek" onPress={hide} style={{ transform: [{ scaleX: spot.flip ? 1 : -1 }] }}>
          <Pet width={size} skin={skin} look={look} mood={mood} lick={lick} />
        </Pressable>
      </Animated.View>
    </View>
  );
}
