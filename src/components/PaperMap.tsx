import { useEffect, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Spot } from '../lib/dishes';
import { bloom } from '../lib/shapes';
import { C } from '../theme';
import { Txt } from './ui';

const PIN = bloom(8, 0.12);
const PIN_SIZE = 44;

/** Real bearings and distances (north is up), then pins are nudged apart so each stays tappable. */
function layout(spots: Spot[], here: { lat: number; lon: number }, w: number, h: number) {
  const far = Math.max(250, ...spots.map((s) => s.meters));
  const reach = Math.min(w, h) / 2 - PIN_SIZE * 0.62;
  const pts = spots.map((s) => {
    const dx = (s.lon - here.lon) * Math.cos((here.lat * Math.PI) / 180);
    const dy = -(s.lat - here.lat);
    const a = Math.atan2(dy, dx);
    const r = 46 + (reach - 46) * (s.meters / far);
    return { x: w / 2 + Math.cos(a) * r * (w > h ? 1.18 : 1), y: h / 2 + Math.sin(a) * r };
  });
  const pad = PIN_SIZE / 2;
  for (let n = 0; n < 60; n++) {
    for (let i = 0; i < pts.length; i++) {
      const push = (dx: number, dy: number, min: number, share: number) => {
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist >= min) return null;
        const by = ((min - dist) / dist) * share;
        return [dx * by || 0.5, dy * by || 0.3] as const;
      };
      for (let j = i + 1; j < pts.length; j++) {
        const m = push(pts[i].x - pts[j].x, pts[i].y - pts[j].y, PIN_SIZE + 3, 0.5);
        if (!m) continue;
        pts[i].x += m[0];
        pts[i].y += m[1];
        pts[j].x -= m[0];
        pts[j].y -= m[1];
      }
      const c = push(pts[i].x - w / 2, pts[i].y - h / 2, 58, 1);
      if (c) {
        pts[i].x += c[0];
        pts[i].y += c[1];
      }
      pts[i].x = Math.min(w - pad, Math.max(pad, pts[i].x));
      pts[i].y = Math.min(h - pad, Math.max(pad, pts[i].y));
    }
  }
  return pts;
}

export function PaperMap({ width, height, spots, here, picked, onPick }: { width: number; height: number; spots: Spot[]; here: { lat: number; lon: number }; picked: string | null; onPick: (id: string) => void }) {
  const still = useReducedMotion();
  const pts = useMemo(() => layout(spots, here, width, height), [spots, here, width, height]);
  const at = spots.findIndex((s) => s.id === picked);
  const to = at >= 0 ? pts[at] : null;
  const dx = to ? to.x - width / 2 : 0;
  const dy = to ? to.y - height / 2 : 0;
  const long = Math.hypot(dx, dy);
  const out = useSharedValue(0);
  useEffect(() => {
    out.value = still ? long : 0;
    if (!still) out.value = withTiming(long, { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [long, picked, still, out]);
  const tongue = useAnimatedStyle(() => ({ width: out.value }));
  const ring = Math.min(width, height) / 2;

  return (
    <View style={{ width, height }}>
      <View style={{ position: 'absolute' }}>
        <Svg width={width} height={height}>
          <Circle cx={width / 2} cy={height / 2} r={ring * 0.98} fill="#FFC650" />
          <Circle cx={width / 2} cy={height / 2} r={ring * 0.6} fill="#FFD47A" />
        </Svg>
      </View>
      <View style={{ position: 'absolute', left: width / 2, top: height / 2 - 6, width: 0, height: 12, transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }] }}>
        <Animated.View style={[{ height: 12, borderRadius: 6, backgroundColor: C.guava }, tongue]} />
      </View>
      <View accessible accessibilityLabel="You are here" style={{ position: 'absolute', left: width / 2 - 29, top: height / 2 - 29 }}>
        <Svg width={58} height={58} viewBox="0 0 64 64">
          <Circle cx={32} cy={32} r={31} fill={C.pista} />
          <Circle cx={32} cy={32} r={20} fill={C.paper} />
          <Circle cx={32 + (long ? (dx / long) * 8 : 2)} cy={32 + (long ? (dy / long) * 8 : 0)} r={11} fill={C.ink} />
        </Svg>
      </View>
      {spots.map((s, i) => {
        const on = s.id === picked;
        return (
          <Pressable
            key={s.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${i + 1}, ${s.name}`}
            onPress={() => onPick(s.id)}
            style={{ position: 'absolute', left: pts[i].x - PIN_SIZE / 2, top: pts[i].y - PIN_SIZE / 2, width: PIN_SIZE, height: PIN_SIZE, alignItems: 'center', justifyContent: 'center', zIndex: on ? 2 : 1 }}>
            <View style={{ position: 'absolute' }}>
              <Svg width={PIN_SIZE} height={PIN_SIZE} viewBox="4 4 92 92">
                <Path d={PIN} fill={on ? C.guava : C.cobalt} />
              </Svg>
            </View>
            <Txt v="bold" color={on ? C.ink : C.paper}>
              {i + 1}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
