import type { ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { C } from '../theme';

/** Phone-width column. Only matters when the app is previewed in a desktop browser. */
export const useScreen = () => {
  const { width, height } = useWindowDimensions();
  return { width: Math.min(width, 440), height };
};

export function Page({ color, children }: { color: string; children: ReactNode }) {
  const { width } = useScreen();
  return (
    <View style={{ flex: 1, backgroundColor: color, alignItems: 'center' }}>
      <View style={{ flex: 1, width }}>{children}</View>
    </View>
  );
}

/** Scissor-cut top edge for the white sheet. */
export function TornEdge({ width, color = C.paper }: { width: number; color?: string }) {
  return (
    <View style={{ height: 22, marginBottom: -1 }}>
      <Svg width={width} height={22} viewBox="0 0 400 22" preserveAspectRatio="none">
        <Path d="M0 12 L58 5 L121 13 L190 3 L262 11 L330 4 L400 14 L400 22 L0 22 Z" fill={color} />
      </Svg>
    </View>
  );
}
