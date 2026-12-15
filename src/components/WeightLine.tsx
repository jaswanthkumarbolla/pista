import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import type { Weight } from '../lib/types';
import { C } from '../theme';
import { Txt } from './ui';

const H = 120;
const PAD = 14;
const when = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Weight over time, spaced by real dates. Scale never zooms in past 4 kg, so daily wobble stays small. */
export function WeightLine({ weights, width }: { weights: Weight[]; width: number }) {
  const list = [...weights].sort((a, b) => a.at - b.at).slice(-14);
  const [picked, setPicked] = useState<number | null>(null);
  const kgs = list.map((w) => w.kg);
  const mid = (Math.min(...kgs) + Math.max(...kgs)) / 2;
  const span = Math.max(4, Math.max(...kgs) - Math.min(...kgs) + 1);
  const t0 = list[0].at;
  const t1 = list[list.length - 1].at;
  const x = (t: number) => (t1 === t0 ? width / 2 : PAD + ((t - t0) / (t1 - t0)) * (width - PAD * 2));
  const y = (kg: number) => H / 2 - ((kg - mid) / span) * (H - PAD * 2);
  const at = Math.min(picked ?? list.length - 1, list.length - 1);
  const slot = width / list.length;
  // Tap anywhere: the nearest reading answers, so no one has to hit a dot.
  const nearest = (px: number) => list.reduce((best, w, i) => (Math.abs(x(w.at) - px) < Math.abs(x(list[best].at) - px) ? i : best), 0);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        <Txt v="title">{list[at].kg} kg</Txt>
        <Txt color={C.inkSoft} style={{ paddingBottom: 4 }}>on {when(list[at].at)}</Txt>
      </View>
      <Pressable
        accessibilityLabel={`Weight from ${list[0].kg} kilograms on ${when(t0)} to ${list[list.length - 1].kg} on ${when(t1)}`}
        onPress={(e) => {
          const px = e.nativeEvent.locationX;
          setPicked(nearest(Number.isFinite(px) ? px : slot * at));
        }}>
        <View style={{ pointerEvents: 'none' }}>
          <Svg width={width} height={H}>
            <Line x1={0} x2={width} y1={H - 1} y2={H - 1} stroke={C.lilacPale} strokeWidth={2} />
            <Polyline points={list.map((w) => `${x(w.at)},${y(w.kg)}`).join(' ')} fill="none" stroke={C.pistaDeep} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
            {list.map((w, i) => (
              <Circle key={w.at} cx={x(w.at)} cy={y(w.kg)} r={i === at ? 8 : 5} fill={i === at ? C.ink : C.pistaDeep} stroke={C.paper} strokeWidth={2} />
            ))}
          </Svg>
        </View>
      </Pressable>
      {list.length > 1 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Txt v="small" color={C.inkSoft}>{when(t0)}</Txt>
          <Txt v="small" color={C.inkSoft}>{when(t1)}</Txt>
        </View>
      )}
    </View>
  );
}
