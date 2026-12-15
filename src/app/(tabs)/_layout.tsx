import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { router } from 'expo-router';

import { Initial } from '../../components/Initial';
import { useScreen } from '../../components/Page';
import { Runner } from '../../components/Runner';
import { TalkButton } from '../../components/TalkButton';
import { Cut, Txt } from '../../components/ui';
import { LEAVES } from '../../lib/shapes';
import { useStore } from '../../lib/store';
import { C } from '../../theme';

const Icon = ({ children }: { children: ReactNode }) => (
  <Svg width={28} height={28} viewBox="0 0 64 64">
    {children}
  </Svg>
);

const ICONS = {
  Home: (
    <Svg width={28} height={28} viewBox="-10 8 120 136">
      {LEAVES.map((d) => (
        <Path key={d} d={d} fill={C.pistaDeep} />
      ))}
    </Svg>
  ),
  Food: (
    <Icon>
      <Path d="M18 26 C14 18 22 16 18 8 M32 26 C28 18 36 16 32 8 M46 26 C42 18 50 16 46 8" stroke={C.marigold} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Path d="M4 32 H60 C60 50 48 60 32 60 C16 60 4 50 4 32 Z" fill={C.ink} />
    </Icon>
  ),
  'Eat out': (
    <Icon>
      <Path d="M6 50 L22 42 L42 50 L58 42 V58 L42 64 L22 56 L6 62 Z" fill={C.cobalt} />
      <Path d="M32 4 C21 4 14 12 14 22 C14 34 32 48 32 48 C32 48 50 34 50 22 C50 12 43 4 32 4 Z" fill={C.guava} />
      <Circle cx={32} cy={21} r={7} fill={C.paper} />
    </Icon>
  ),
};

function Tab({ name, isFocused, ref: _ref, ...rest }: TabTriggerSlotProps & { name: keyof typeof ICONS }) {
  return (
    <Pressable {...rest} accessibilityRole="tab" accessibilityLabel={name} accessibilityState={{ selected: !!isFocused }} style={{ flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
      {isFocused && <Cut color={C.pistaPale} seed={name.length} />}
      <View>{ICONS[name]}</View>
      <Txt v="small" style={isFocused ? { fontFamily: 'Gabarito_700Bold' } : undefined}>
        {name}
      </Txt>
    </Pressable>
  );
}

export default function TabsLayout() {
  const inset = useSafeAreaInsets();
  const { width } = useScreen();
  const { profile } = useStore();
  return (
    <Tabs style={{ flex: 1, backgroundColor: C.paper }}>
      <TabSlot style={{ flex: 1 }} />
      {/* You, your plan and your week: always one tap away, top right. */}
      <Pressable accessibilityRole="button" accessibilityLabel="Your profile and week" onPress={() => router.push('/me')} hitSlop={8} style={({ pressed }) => ({ position: 'absolute', top: inset.top + 10, right: 14, transform: [{ scale: pressed ? 0.92 : 1 }, { rotate: '-6deg' }] })}>
        <Initial name={profile?.name ?? ''} size={46} />
      </Pressable>
      <Runner width={width} />
      <TabList style={{ width, alignSelf: 'center', justifyContent: 'space-between', gap: 6, backgroundColor: C.paper, paddingTop: 6, paddingHorizontal: 14, paddingBottom: Math.max(8, inset.bottom) }}>
        <TabTrigger name="home" href="/" asChild>
          <Tab name="Home" />
        </TabTrigger>
        <TabTrigger name="food" href="/food" asChild>
          <Tab name="Food" />
        </TabTrigger>
        <TabTrigger name="out" href="/out" asChild>
          <Tab name="Eat out" />
        </TabTrigger>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 60, paddingBottom: 5 }}>
          <TalkButton label={profile?.petName ?? 'Pista'} />
        </View>
      </TabList>
    </Tabs>
  );
}
