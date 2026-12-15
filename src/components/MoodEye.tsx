import Svg, { Circle, Path } from 'react-native-svg';

import type { Mood } from '../lib/types';
import { C, SKINS } from '../theme';

export const MOODS: { key: Mood; label: string; lid: number; color: string }[] = [
  { key: 'bright', label: 'Bright', lid: 0, color: C.marigold },
  { key: 'okay', label: 'Okay', lid: 0.22, color: C.pista },
  { key: 'tired', label: 'Tired', lid: 0.6, color: SKINS.violet.body },
  { key: 'stressed', label: 'Tense', lid: -1, color: C.guava },
  { key: 'low', label: 'Low', lid: 0.42, color: '#8FB4F2' },
];

/** The pet's eye, doing the face for you. */
export function MoodEye({ lid, color, size = 52 }: { lid: number; color: string; size?: number }) {
  const tense = lid < 0;
  const y = 12 + 40 * Math.max(0, lid);
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Circle cx={32} cy={32} r={31} fill={color} />
      <Circle cx={32} cy={32} r={20} fill={C.paper} />
      <Circle cx={32} cy={lid > 0.3 ? 38 : 32} r={tense ? 6 : 11} fill={C.ink} />
      {lid > 0 && <Path d={`M10 8 H54 V${y} Q32 ${y + 6} 10 ${y} Z`} fill={color} />}
      {tense && <Path d="M8 10 H56 V17 L32 26 L8 13 Z" fill={color} />}
    </Svg>
  );
}
