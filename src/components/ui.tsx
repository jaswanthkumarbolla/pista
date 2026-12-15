import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';

import { C, F } from '../theme';

type Variant = 'title' | 'big' | 'body' | 'bold' | 'small';

export function Txt({ v = 'body', color = C.ink, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  return <Text {...rest} style={[styles[v], { color }, style]} />;
}

/** Four corners, each nudged a little, so every piece looks snipped by hand. */
const SNIPS = [
  '0.6,5 99.2,0 100,94 1.2,100',
  '0,0 100,6 98.8,100 0.8,93',
  '1.4,3 98.6,1 100,100 0,95',
  '0,7 99,2 99.6,95 1,99',
];

export function Cut({ color, seed = 0 }: { color: string; seed?: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Polygon points={SNIPS[seed % SNIPS.length]} fill={color} />
      </Svg>
    </View>
  );
}

export function Btn({
  label,
  onPress,
  color = C.ink,
  textColor = C.paper,
  seed = 0,
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  textColor?: string;
  seed?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, { opacity: disabled ? 0.35 : 1, transform: [{ rotate: pressed ? '-1.2deg' : '0deg' }] }, style]}>
      <Cut color={color} seed={seed} />
      <Txt v="bold" color={textColor} style={{ fontSize: 18, textAlign: 'center' }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function LinkBtn({ label, onPress, color = C.ink }: { label: string; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={8} style={styles.link}>
      <Txt v="bold" color={color} style={{ textDecorationLine: 'underline' }}>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Chip({
  label,
  on,
  onPress,
  seed = 0,
  onColor = C.pista,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  seed?: number;
  onColor?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && { transform: [{ rotate: '-1.5deg' }] }]}>
      <Cut color={on ? onColor : C.lilacPale} seed={seed} />
      <Txt v={on ? 'bold' : 'body'}>{label}</Txt>
    </Pressable>
  );
}

export function Field({ label, style, ...rest }: TextInputProps & { label: string }) {
  return (
    <View style={[{ flexGrow: 1, flexBasis: 0 }, style]}>
      <Txt v="small" color={C.inkSoft}>
        {label}
      </Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor="#9C8DB3" {...rest} style={styles.input} />
    </View>
  );
}

export const Row = ({ children, gap = 8, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', gap }, style]}>{children}</View>
);

const styles = StyleSheet.create({
  title: { fontFamily: F.display, fontSize: 27, lineHeight: 34 },
  big: { fontFamily: F.display, fontSize: 58, lineHeight: 66 },
  body: { fontFamily: F.body, fontSize: 17, lineHeight: 23 },
  bold: { fontFamily: F.bold, fontSize: 17, lineHeight: 23 },
  small: { fontFamily: F.body, fontSize: 14, lineHeight: 19 },
  btn: { minHeight: 58, justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 14 },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8 },
  chip: { minHeight: 46, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  input: {
    fontFamily: F.bold,
    fontSize: 22,
    color: C.ink,
    borderBottomWidth: 4,
    borderBottomColor: C.ink,
    paddingVertical: 8,
    minHeight: 48,
    width: '100%',
  },
});
