import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { SKINS } from '../theme';
import { useChat } from './Chat';
import { LiveEye } from './Gaze';
import { Txt } from './ui';

/** A speech bubble with Pista's eye in it. It watches you, and it is always in the same place. */
export function TalkButton({ label = 'Pista', size = 62, floating }: { label?: string; size?: number; floating?: boolean }) {
  const chat = useChat();
  const still = useReducedMotion();
  const lid = useSharedValue(0.08);
  const idle = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    lid.value = withRepeat(withSequence(withDelay(3400, withTiming(1, { duration: 90 })), withTiming(0.08, { duration: 150 })), -1);
  }, [lid, still]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Talk to ${label}`} onPress={() => chat.open()} style={({ pressed }) => ({ alignItems: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <View style={{ width: size * 1.16, height: size }}>
        <Svg width={size * 1.16} height={size} viewBox="0 0 116 100" style={{ position: 'absolute' }}>
          <Path d="M8 10 L106 4 L112 74 L62 79 L44 98 L42 80 L4 78 Z" fill={SKINS.rose.body} />
        </Svg>
        <View style={{ position: 'absolute', left: size * 0.33, top: size * 0.16 }}>
          <LiveEye r={size * 0.25} lid={lid} lidColor={SKINS.rose.deep} idle={idle} />
        </View>
      </View>
      {!floating && <Txt v="small" style={{ fontFamily: 'Gabarito_700Bold' }}>{label}</Txt>}
    </Pressable>
  );
}
