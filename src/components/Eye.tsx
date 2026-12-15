import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { bloom } from '../lib/shapes';
import { C } from '../theme';

const RING = bloom(22, 0.025);

/** The scanner is the pet's eye. Its eyelids are the shutter. */
export function Eye({ size, closed, children }: { size: number; closed: boolean; children: ReactNode }) {
  const lid = useSharedValue(1);
  useEffect(() => {
    lid.value = withTiming(closed ? 1 : 0, { duration: closed ? 130 : 420, easing: Easing.out(Easing.cubic) });
  }, [closed, lid]);
  const hole = size * 0.8;
  const top = useAnimatedStyle(() => ({ height: hole * 0.53 * lid.value }));
  const bottom = useAnimatedStyle(() => ({ height: hole * 0.53 * lid.value }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="8 8 84 84" style={{ position: 'absolute' }}>
        <Path d={RING} fill={C.pistaDeep} />
      </Svg>
      <View style={{ width: hole, height: hole, borderRadius: hole / 2, overflow: 'hidden', backgroundColor: C.ink }}>
        {children}
        <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: C.pista }, top]} />
        <Animated.View style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: C.pista }, bottom]} />
      </View>
    </View>
  );
}
