import { usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { SkinName } from '../theme';
import { RUN } from './arrive';
import { Pet } from './Pet';

const STOPS = ['/', '/food', '/out'];
const SKIN: SkinName[] = ['green', 'amber', 'blue'];
const SIZE = 104;

/** Between tabs, Pista rises behind the menu bar, walks over to the new tab, changing colour, and sinks out of sight. */
export function Runner({ width }: { width: number }) {
  const at = STOPS.indexOf(usePathname());
  const last = useRef(at);
  const still = useReducedMotion();
  const [trip, setTrip] = useState<{ from: number; to: number; n: number } | null>(null);
  const go = useSharedValue(0);
  const stride = useSharedValue(0);

  useEffect(() => {
    const from = last.current;
    if (at >= 0) last.current = at;
    if (still || at < 0 || from < 0 || from === at) return;
    setTrip((t) => ({ from, to: at, n: (t?.n ?? 0) + 1 }));
  }, [at, still]);

  useEffect(() => {
    if (!trip) return;
    go.value = 0;
    stride.value = 0;
    stride.value = withTiming(9 + Math.abs(trip.to - trip.from) * 5, { duration: RUN, easing: Easing.inOut(Easing.sin) });
    go.value = withTiming(1, { duration: RUN, easing: Easing.inOut(Easing.sin) }, (done) => {
      if (done) scheduleOnRN(setTrip, null);
    });
  }, [trip, go, stride]);

  const slot = (width - 28) / 4;
  const x = (i: number) => 14 + slot * (i + 0.5) - SIZE / 2;
  const a = trip ? x(trip.from) : 0;
  const b = trip ? x(trip.to) : 0;
  const run = useAnimatedStyle(() => {
    const t = go.value;
    const rise = Math.min(1, Math.min(t, 1 - t) * 3.4);
    const up = rise * rise * (3 - 2 * rise);
    return { transform: [{ translateX: a + (b - a) * t }, { translateY: (1 - up) * 96 }, { scaleX: b < a ? -1 : 1 }] };
  });
  if (!trip) return null;
  return (
    <View style={{ width, height: 0, alignSelf: 'center', pointerEvents: 'none' }}>
      <Animated.View key={trip.n} style={[{ position: 'absolute', bottom: -9, left: 0 }, run]}>
        <Recolour from={SKIN[trip.from]} to={SKIN[trip.to]} stride={stride} />
      </Animated.View>
    </View>
  );
}

function Recolour({ from, to, stride }: { from: SkinName; to: SkinName; stride: React.ComponentProps<typeof Pet>['stride'] }) {
  const [skin, setSkin] = useState(from);
  useEffect(() => setSkin(to), [to]);
  return <Pet width={SIZE} skin={skin} stride={stride} lidAt={0} />;
}
