import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { C } from '../theme';
import { Txt } from './ui';

/** Your first letter on a scalloped paper badge: the way into your profile. */
export function Initial({ name, size = 44 }: { name: string; size?: number }) {
  const letter = (name.trim()[0] ?? '').toUpperCase();
  const r = 50;
  const points = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const k = i % 2 ? r * 0.9 : r;
    return `${50 + Math.cos(a) * k},${50 + Math.sin(a) * k}`;
  });
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Path d={`M${points.join(' L')} Z`} fill={C.marigold} />
        <Path d="M50 14 A36 36 0 1 1 49.9 14 Z" fill={C.ink} />
      </Svg>
      {letter ? (
        <Txt v="title" color={C.paper} style={{ fontSize: size * 0.42, lineHeight: size * 0.52 }}>{letter}</Txt>
      ) : (
        <Svg width={size * 0.5} height={size * 0.5} viewBox="0 0 40 40">
          <Path d="M20 6 A7 7 0 1 1 19.9 6 Z M6 36 C6 26 34 26 34 36 Z" fill={C.paper} />
        </Svg>
      )}
    </View>
  );
}
