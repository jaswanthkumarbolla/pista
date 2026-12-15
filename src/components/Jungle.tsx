import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { LEAVES, bloom, frond } from '../lib/shapes';
import type { Meal } from '../lib/types';
import { C } from '../theme';
import { Pet, type PetMood } from './Pet';

type Kind = 'protein' | 'carbs' | 'fat';
type Plant = { id: string; kind: Kind; x: number; y: number; size: number; tilt: number; delay: number };

// Slots as fractions of the scene. Edges fill first so the pet always stays visible.
const FROND_X = [0.02, 0.8, 0.2, 0.64, 0.42, 0.1, 0.72];
const BLOOM_AT = [[0.7, 0.05], [0.06, 0.12], [0.4, 0.02], [0.82, 0.3], [0.24, 0.0], [0.56, 0.12], [0.0, 0.36]] as const;
const LEAF_X = [0.66, 0.1, 0.86, 0.34, -0.04, 0.5, 0.76];

/** Plant size follows grams: area, not height, so a double portion looks like double. */
const grow = (grams: number, full: number, min: number, max: number) =>
  Math.min(max, Math.max(min, max * Math.sqrt(grams / full)));

export function plantsFor(meals: Meal[]): Plant[] {
  // Start from a different slot each date, so every day is its own picture and stays that way.
  const turn = meals.length ? new Date(meals[0].at).getDate() * 3 : 0;
  return meals.flatMap((m, i) => {
    const s = (i + turn) % 7;
    const d = 120 + i * 130;
    const out: Plant[] = [];
    if (m.protein >= 3) out.push({ id: `${m.id}p`, kind: 'protein', x: FROND_X[s], y: 1, size: grow(m.protein, 45, 62, 152), tilt: (s % 2 ? 1 : -1) * 5, delay: d });
    if (m.carbs >= 5) out.push({ id: `${m.id}c`, kind: 'carbs', x: BLOOM_AT[s][0], y: BLOOM_AT[s][1], size: grow(m.carbs, 100, 40, 104), tilt: s * 14, delay: d + 70 });
    if (m.fat >= 3) out.push({ id: `${m.id}f`, kind: 'fat', x: LEAF_X[s], y: 1, size: grow(m.fat, 40, 46, 112), tilt: (s % 2 ? -1 : 1) * 10, delay: d + 140 });
    return out;
  });
}

const LEAD_COLOR = { protein: 'cobalt', carbs: 'marigold', fat: 'guava' } as const;

/** The macro a meal stands out for, measured against a typical 20/52/28 calorie split. */
export function leadMacro(m: Pick<Meal, 'protein' | 'carbs' | 'fat'>): Kind {
  const score: [Kind, number][] = [
    ['protein', (m.protein * 4) / 0.2],
    ['carbs', (m.carbs * 4) / 0.52],
    ['fat', (m.fat * 9) / 0.28],
  ];
  return score.sort((a, b) => b[1] - a[1])[0][0];
}

const FROND = frond(5);
const BLOOM = bloom(8, 0.17);

export function PlantArt({ kind, size, night }: { kind: Kind; size: number; night?: boolean }) {
  if (kind === 'carbs')
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={BLOOM} fill={C.marigold} />
        <Circle cx={50} cy={50} r={13} fill={C.paper} />
      </Svg>
    );
  return (
    <Svg width={size} height={size * 1.4} viewBox="0 0 100 140">
      {kind === 'protein' ? <Path d={FROND} fill={night ? C.cobaltNight : C.cobalt} /> : LEAVES.map((d) => <Path key={d} d={d} fill={C.guava} />)}
    </Svg>
  );
}

function Sprout({ plant, w, h, night }: { plant: Plant; w: number; h: number; night?: boolean }) {
  const still = useReducedMotion();
  const g = useSharedValue(still ? 1 : 0.45); // never 0: a stalled animation must not hide the day
  useEffect(() => {
    if (!still) g.value = withDelay(plant.delay, withSpring(1, { damping: 11, stiffness: 120 }));
  }, [g, plant.delay, still]);
  const grounded = plant.y === 1;
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${plant.tilt}deg` }, { scale: g.value }] }));
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: plant.x * w,
          transformOrigin: grounded ? 'bottom' : 'center',
          ...(grounded ? { bottom: h * 0.06 } : { top: plant.y * h }),
        },
        style,
      ]}>
      <PlantArt kind={plant.kind} size={plant.size} night={night} />
    </Animated.View>
  );
}

/** A day as a small still picture, for the gallery. Same plants, same places, scaled from a full-width scene. */
export function Postcard({ meals, width, height }: { meals: Meal[]; width: number; height: number }) {
  const k = (width / 390) * 1.5;
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      {plantsFor(meals).map((p) => (
        <View
          key={p.id}
          style={{
            position: 'absolute',
            left: p.x * width * 0.86,
            transformOrigin: p.y === 1 ? 'bottom' : 'center',
            transform: [{ rotate: `${p.tilt}deg` }],
            ...(p.y === 1 ? { bottom: height * 0.07 } : { top: height * 0.06 + p.y * height }),
          }}>
          <PlantArt kind={p.kind} size={p.size * k} />
        </View>
      ))}
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: height * 0.09, backgroundColor: C.ink }} />
    </View>
  );
}

/** The day, drawn: every logged meal adds plants around the pet. */
export function Jungle({
  width,
  height,
  meals,
  mood,
  lick,
  look,
  night,
  petScale = 0.68,
  pet = true,
  walkIn = false,
}: {
  width: number;
  height: number;
  meals: Meal[];
  mood?: PetMood;
  lick?: number;
  look?: 'ahead' | 'up' | 'down';
  night?: boolean;
  petScale?: number;
  pet?: boolean;
  /** Pista strolls in from the left once. */
  walkIn?: boolean;
}) {
  const petW = Math.min(width * petScale, height * 1.2);
  // The tallest frond is about 213 high. Shrink every plant together so it never crowds a short scene.
  const fit = Math.min(1, (height * 0.7) / 213);
  const still = useReducedMotion();
  const walk = useSharedValue(walkIn && !still ? 1 : 0);
  useEffect(() => {
    walk.value = withTiming(0, { duration: 1700, easing: Easing.out(Easing.quad) });
  }, [walk]);
  const stroll = useAnimatedStyle(() => ({
    transform: [{ translateX: -walk.value * width * 0.75 }, { translateY: -Math.abs(Math.sin(walk.value * 16)) * 7 }],
  }));
  const patches = meals.map((m) => C[LEAD_COLOR[leadMacro(m)]]);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityLabel={`Jungle grown from ${meals.length} ${meals.length === 1 ? 'meal' : 'meals'}`}>
        {plantsFor(meals).map((p) => (
          <Sprout key={p.id} plant={{ ...p, size: p.size * fit }} w={width} h={height} night={night} />
        ))}
      </View>
      <View style={{ position: 'absolute', bottom: 0, left: 0 }}>
        <Svg width={width} height={height * 0.13} viewBox="0 0 400 40" preserveAspectRatio="none">
          <Path d="M0 12 L64 7 L150 13 L236 6 L318 12 L400 5 L400 24 L300 30 L210 24 L120 31 L0 27 Z" fill={night ? C.lilac : C.ink} />
        </Svg>
      </View>
      {pet && (
        <Animated.View style={[{ position: 'absolute', left: (width - petW) / 2, bottom: height * 0.055 }, stroll]}>
          <Pet width={petW} mood={mood} patches={patches} lick={lick} look={look} />
        </Animated.View>
      )}
    </View>
  );
}
