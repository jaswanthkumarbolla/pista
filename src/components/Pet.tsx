import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { bloom, tail } from '../lib/shapes';
import { LiveEye } from './Gaze';
import { C, SKINS, type SkinName } from '../theme';

export type PetMood = 'happy' | 'curious' | 'sleepy';

const W = 320;
const H = 250;
const EYE = { x: 227, y: 95, r: 24 };
const MOUTH = { x: 284, y: 120 };
const TAIL = tail();
const SPOT = bloom(6, 0.16);

// Where the day's meals show up on the body.
const SPOTS = [
  [132, 104, 0.34],
  [170, 138, 0.26],
  [96, 142, 0.28],
  [166, 92, 0.2],
  [128, 160, 0.2],
] as const;

/** Drawn from the hip down, so each leg can swing from its own joint. */
const LEGS = {
  farFront: { d: 'M188 160 L212 190 L200 223 L208 225', x: 188, y: 160, w: 17, turn: 1 },
  farBack: { d: 'M116 172 L138 196 L130 225 L138 227', x: 116, y: 172, w: 17, turn: -1 },
  nearFront: { d: 'M172 168 L186 198 L170 225 L180 227', x: 172, y: 168, w: 19, turn: -1 },
  nearBack: { d: 'M92 172 L78 200 L94 226 L104 228', x: 92, y: 172, w: 19, turn: 1 },
} as const;

function Leg({ leg, k, color, stride }: { leg: keyof typeof LEGS; k: number; color: string; stride: SharedValue<number> }) {
  const { d, x, y, w, turn } = LEGS[leg];
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.sin(stride.value) * 17 * turn}deg` }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${x * k}px ${y * k}px` }, swing]}>
      <Svg width={W * k} height={H * k} viewBox={`0 0 ${W} ${H}`}>
        <Path d={d} stroke={color} strokeWidth={w} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

type Props = {
  width: number;
  mood?: PetMood;
  /** Colours of today's meals, worn as patches. */
  patches?: string[];
  /** Change this number to make the tongue shoot out. */
  lick?: number;
  look?: 'ahead' | 'up' | 'down';
  /** How far the eyelid rests, 0 open to 1 shut. Defaults to the mood's own. */
  lidAt?: number;
  /** Hanging upside down: the mouth is drawn inverted so it still reads as a smile. */
  hanging?: boolean;
  /** Opens and shuts the mouth while the voice is playing. */
  talking?: boolean;
  /** Changing this washes the new colour over the body, head first. */
  skin?: SkinName;
  /** Drives the legs. Raise it as the pet moves and it walks. */
  stride?: SharedValue<number>;
};

type ArtProps = { k: number; skin: SkinName; patches: string[]; mood: PetMood; hanging: boolean; stride: SharedValue<number>; sway: SharedValue<number> };

function Art({ k, skin, patches, mood, hanging, stride, sway }: ArtProps) {
  const S = SKINS[skin];
  const wag = useAnimatedStyle(() => ({ transform: [{ rotate: `${(sway.value - 0.5) * 9 + Math.sin(stride.value * 0.5) * 5}deg` }] }));
  return (
    <View style={{ width: W * k, height: H * k }}>
      <Leg leg="farFront" k={k} color={S.deep} stride={stride} />
      <Leg leg="farBack" k={k} color={S.deep} stride={stride} />
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: `${96 * k}px ${150 * k}px` }, wag]}>
        <Svg width={W * k} height={H * k} viewBox={`0 0 ${W} ${H}`}>
          <Path d={TAIL} fill={S.body} />
        </Svg>
      </Animated.View>
      <View style={StyleSheet.absoluteFill}>
        <Svg width={W * k} height={H * k} viewBox={`0 0 ${W} ${H}`}>
          {/* back crest, soft scallops */}
          <Path
            d="M66 136 C56 116 74 100 92 110 C86 88 110 76 124 90 C124 68 150 60 162 76 C168 56 192 58 194 82 L184 118 L90 156 Z"
            fill={S.deep}
          />
          <Path
            d="M62 160 C64 112 104 78 150 74 C178 72 196 84 204 100 L214 150 C198 182 156 196 118 192 C86 190 60 184 62 160 Z"
            fill={S.body}
          />
          {patches.slice(-5).map((color, i) => {
            const [x, y, s] = SPOTS[i];
            return (
              <G key={i} x={x - 50 * s} y={y - 50 * s} scale={s}>
                <Path d={SPOT} fill={color} />
              </G>
            );
          })}
          {/* a big round head with a soft casque */}
          <Path
            d="M168 108 C164 70 178 34 200 20 C212 13 222 18 228 30 C233 41 243 50 256 57 C280 69 299 86 298 106 C297 126 280 137 258 141 L214 158 C186 156 171 138 168 108 Z"
            fill={S.body}
          />
          <Path d="M189 60 C191 45 198 34 206 29 C212 35 216 44 219 53 C208 51 198 53 189 60 Z" fill={S.deep} />
          <Path
            d={hanging ? 'M290 126 C282 112 268 112 258 124' : mood === 'sleepy' ? 'M289 118 C280 125 270 127 260 126' : 'M290 114 C286 129 268 134 256 125'}
            stroke={C.ink}
            strokeWidth={5}
            fill="none"
            strokeLinecap="round"
          />
          <Ellipse cx={212} cy={139} rx={13} ry={8} fill={S.cheek} />
          <Circle cx={EYE.x} cy={EYE.y} r={34} fill={S.pale} />
        </Svg>
      </View>
      <Leg leg="nearFront" k={k} color={S.body} stride={stride} />
      <Leg leg="nearBack" k={k} color={S.body} stride={stride} />
    </View>
  );
}

export function Pet({ width, mood = 'happy', patches = [], lick = 0, look = 'ahead', lidAt, hanging = false, talking = false, skin = 'green', stride }: Props) {
  const k = width / W;
  const still = useReducedMotion();
  const standing = useSharedValue(0);
  const [worn, setWorn] = useState<SkinName>(skin);
  const next = skin === worn ? null : skin;
  const wash = useSharedValue(0);
  const washStyle = useAnimatedStyle(() => ({ width: wash.value * width }));
  useEffect(() => {
    if (!next) return;
    if (still) return setWorn(next);
    wash.value = 0;
    wash.value = withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(setWorn, next);
    });
  }, [next, still, wash]);
  const breathe = useSharedValue(0);
  const legs = stride ?? standing;
  const art = { patches, mood, hanging, stride: legs, sway: breathe };
  const glance = useSharedValue(0);
  const tongue = useSharedValue(0);
  const rest = lidAt ?? (mood === 'sleepy' ? 0.55 : mood === 'curious' ? 0 : 0.1);
  const lid = useSharedValue(rest);

  useEffect(() => {
    lid.value = withTiming(rest, { duration: 200 });
    if (still) return;
    const shut = { duration: 90 };
    lid.value = withRepeat(
      withSequence(
        withTiming(rest, { duration: 200 }),
        withDelay(2600, withTiming(1, shut)),
        withTiming(rest, { duration: 140 }),
        withDelay(3900, withTiming(1, shut)),
        withTiming(rest, shut),
        withTiming(1, shut),
        withTiming(rest, { duration: 140 }),
      ),
      -1,
    );
    return () => cancelAnimation(lid);
  }, [rest, still, lid]);

  useEffect(() => {
    if (still) return;
    breathe.value = withRepeat(withTiming(1, { duration: 2300, easing: Easing.inOut(Easing.quad) }), -1, true);
    glance.value = withRepeat(
      withSequence(
        withDelay(1800, withTiming(0.32, { duration: 260 })),
        withDelay(1500, withTiming(-0.2, { duration: 320 })),
        withDelay(1200, withTiming(0.08, { duration: 260 })),
      ),
      -1,
    );
    return () => {
      cancelAnimation(breathe);
      cancelAnimation(glance);
    };
  }, [still, breathe, glance]);

  useEffect(() => {
    if (!lick || still) return;
    tongue.value = withSequence(
      withTiming(1, { duration: 130, easing: Easing.out(Easing.cubic) }),
      withDelay(110, withTiming(0, { duration: 210, easing: Easing.in(Easing.quad) })),
    );
  }, [lick, still, tongue]);

  const jaw = useSharedValue(0);
  useEffect(() => {
    if (!talking) {
      jaw.value = withTiming(0, { duration: 120 });
      return;
    }
    if (still) {
      jaw.value = 0.6;
      return;
    }
    // Uneven on purpose, so it reads as speech and not a metronome.
    jaw.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 110 }),
        withTiming(0.25, { duration: 90 }),
        withTiming(0.7, { duration: 130 }),
        withTiming(0.1, { duration: 120 }),
      ),
      -1,
    );
    return () => cancelAnimation(jaw);
  }, [talking, still, jaw]);
  const jawStyle = useAnimatedStyle(() => ({ height: 22 * k * jaw.value, opacity: jaw.value > 0.05 ? 1 : 0 }));

  const body = useAnimatedStyle(() => ({ transform: [{ translateY: breathe.value * -3 * k }, { rotate: `${Math.sin(legs.value) * 1.6}deg` }] }));
  const tongueStyle = useAnimatedStyle(() => ({
    width: tongue.value * 150 * k,
    opacity: tongue.value > 0.01 ? 1 : 0,
  }));

  return (
    <View style={{ width, height: H * k, pointerEvents: 'none' }} accessible accessibilityLabel="Your chameleon">
      <Animated.View style={[StyleSheet.absoluteFill, body]}>
        <Animated.View
          style={[
            styles.tongue,
            { left: (MOUTH.x - 14) * k, top: (MOUTH.y - 4) * k, height: 9 * k, borderRadius: 5 * k },
            tongueStyle,
          ]}>
          <View style={[styles.tip, { width: 24 * k, height: 24 * k, borderRadius: 12 * k, right: -6 * k, top: -7 * k }]} />
        </Animated.View>
        <Art k={k} skin={worn} {...art} />
        {next && (
          <Animated.View style={[{ position: 'absolute', right: 0, top: 0, bottom: 0, overflow: 'hidden' }, washStyle]}>
            <View style={{ position: 'absolute', right: 0, top: 0 }}>
              <Art k={k} skin={next} {...art} />
            </View>
          </Animated.View>
        )}
        <Animated.View style={[{ position: 'absolute', left: 258 * k, top: 122 * k, width: 27 * k, borderRadius: 13 * k, backgroundColor: C.ink }, jawStyle]} />
        <View style={{ position: 'absolute', left: (EYE.x - EYE.r) * k, top: (EYE.y - EYE.r) * k }}>
          <LiveEye r={EYE.r * k} lid={lid} lidColor={SKINS[skin].deep} idle={glance} idleY={look === 'up' ? -0.28 : look === 'down' ? 0.28 : 0} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  tongue: { position: 'absolute', backgroundColor: C.guava },
  tip: { position: 'absolute', backgroundColor: C.guava },
});
