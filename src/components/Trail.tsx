import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { locate, vine } from '../lib/vine';
import { C, type SkinName } from '../theme';
import { RUN } from './arrive';
import { Pet, type PetMood } from './Pet';

const LEAF = 'M2 30 C6 8 26 0 48 4 C46 24 28 38 2 30 Z';

/**
 * The vine down the page, and Pista walking along it. Scrolling moves him, with a little weight, so he speeds up,
 * settles, turns round when you scroll back, and hangs upside down where the vine crosses over.
 */
export function Trail({ width, view, feet, scroll, skins, mood, lick, patches }: { width: number; view: number; feet: number[]; scroll: SharedValue<number>; skins: SkinName[]; mood?: PetMood; lick: number; patches: string[] }) {
  const still = useReducedMotion();
  const v = useMemo(() => vine(width, feet), [width, feet]);
  const page = feet[feet.length - 1];
  const big = Math.min(width * 0.62, 260);
  const side = Math.min(width * 0.31, 126);

  // Where along the vine he should be for each scroll position: sideways stretches count for less, so he stays in view.
  const steps = useMemo(() => {
    const cost = [0];
    for (let i = 1; i < v.x.length; i++) cost.push(cost[i - 1] + Math.abs(v.y[i] - v.y[i - 1]) + Math.abs(v.x[i] - v.x[i - 1]) * 0.45);
    const from = cost[v.len.findIndex((l) => l >= v.start)];
    const span = cost[cost.length - 1] - from;
    const end = Math.max(1, page - view);
    // The sine keeps him nearer the middle of the screen during the climb, clear of the menu bar.
    return cost.map((c) => {
      const p = (c - from) / span;
      return p * end + (p > 0 ? Math.min(130, end / 5) * Math.sin(Math.PI * p) : 0);
    });
  }, [v, page, view]);

  const enter = useSharedValue(still ? 1 : 0);
  useFocusEffect(
    useCallback(() => {
      if (still) return;
      enter.value = 0;
      enter.value = withDelay(RUN * 0.5, withTiming(1, { duration: 1700, easing: Easing.out(Easing.cubic) }));
    }, [enter, still]),
  );

  const { len, x, y, turn, total, start } = v;
  const pulled = useDerivedValue(() => {
    const s = Math.max(0, scroll.value);
    const { i, t } = locate(steps, s);
    const goal = Math.min(total, len[i] + (len[i + 1] - len[i]) * t);
    return still ? goal : withSpring(goal, { damping: 24, stiffness: 110, mass: 0.9 });
  }, [steps, len, total]);
  const at = useDerivedValue(() => pulled.value - start * (1 - enter.value) * 0.9, [start]);

  const way = useSharedValue(1);
  useAnimatedReaction(
    () => at.value,
    (now, was) => {
      if (was === null) return;
      const to = now - was > 0.6 ? 1 : now - was < -0.6 ? -1 : 0;
      if (to && Math.abs(way.value) === 1 && way.value !== to) way.value = withTiming(to, { duration: still ? 0 : 260 });
    },
  );
  const stride = useDerivedValue(() => at.value / 17);

  const [stop, setStop] = useState(0);
  useAnimatedReaction(
    () => {
      const { i } = locate(len, Math.max(0, at.value));
      let n = 0;
      while (n < feet.length - 1 && y[i] > feet[n] + 30) n++;
      return n;
    },
    (now, was) => {
      if (now !== was) scheduleOnRN(setStop, now);
    },
    [len, y, feet],
  );

  const walk = useAnimatedStyle(() => {
    const { i, t } = locate(len, Math.max(0, at.value));
    const mix = (list: number[]) => list[i] + (list[i + 1] - list[i]) * t;
    const a = mix(turn);
    // Big on the hero branch, small on the way down, and middling on the ground.
    const out = Math.min(1, Math.max(0, (at.value - start) / (width * 0.5)));
    const home = Math.min(1, Math.max(0, (at.value - total + width * 0.6) / (width * 0.5)));
    const size = big + (side - big) * out * out * (3 - 2 * out) + (width * 0.42 - side) * home;
    const lift = size * 0.325;
    return {
      transform: [
        { translateX: mix(x) + Math.sin(a) * lift - big / 2 },
        { translateY: mix(y) - Math.cos(a) * lift - (big * 250) / 640 },
        { rotate: `${a}rad` },
        { scaleX: (way.value * size) / big },
        { scaleY: size / big },
      ],
    };
  }, [v, width, big, side]);

  const leaves = useMemo(() => {
    const out: { at: number; x: number; y: number; a: number; s: number }[] = [];
    for (let l = width * 0.8, n = 0; l < total - width * 0.5; l += n % 2 ? 66 : 92, n++) {
      const { i } = locate(len, l);
      out.push({ at: l, x: x[i], y: y[i], a: turn[i] + (n % 2 ? 0.5 : 0.95), s: n % 3 ? 30 : 40 });
    }
    return out;
  }, [len, x, y, turn, total, width]);

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', pointerEvents: 'none' }]}>
      <Svg width={width} height={page} style={{ position: 'absolute' }}>
        <Path d={v.d} stroke={C.pistaDeep} strokeWidth={11} strokeLinecap="round" fill="none" />
      </Svg>
      {leaves.map((l) => (
        <Leaf key={l.at} leaf={l} at={at} />
      ))}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, walk]}>
        <Pet width={big} skin={skins[stop]} mood={mood} lick={lick} patches={patches} stride={stride} />
      </Animated.View>
    </View>
  );
}

/** Curled until he walks past, then it opens. */
function Leaf({ leaf, at }: { leaf: { at: number; x: number; y: number; a: number; s: number }; at: SharedValue<number> }) {
  const open = useDerivedValue(() => withSpring(at.value > leaf.at - 40 ? 1 : 0.35, { damping: 10, stiffness: 120 }));
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${leaf.a + (1 - open.value) * 0.9}rad` }, { scale: open.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: leaf.x, top: leaf.y - leaf.s * 0.5, transformOrigin: 'left' }, style]}>
      <Svg width={leaf.s * 1.2} height={leaf.s} viewBox="0 0 50 40">
        <Path d={LEAF} fill={C.pista} />
      </Svg>
    </Animated.View>
  );
}
