import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Page, useScreen } from '../components/Page';
import { Pet } from '../components/Pet';
import { Btn, LinkBtn, Txt } from '../components/ui';
import { bloom } from '../lib/shapes';
import { C } from '../theme';

const BIG = bloom(10, 0.1);
// Four in, six out: the longer breath out is the calming half. Six rounds make a minute.
const IN = 4000;
const OUT = 6000;
const ROUNDS = 6;

export default function Breathe() {
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const [step, setStep] = useState(0); // even: in, odd: out
  const size = useSharedValue(0.5);
  const done = step >= ROUNDS * 2;
  const inward = step % 2 === 0;

  useEffect(() => {
    if (done) return;
    const ms = inward ? IN : OUT;
    size.value = withTiming(inward ? 1 : 0.5, { duration: ms, easing: Easing.inOut(Easing.sin) });
    // Felt through the phone, so it works with eyes closed.
    if (Platform.OS !== 'web') Haptics.impactAsync(inward ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const t = setTimeout(() => setStep((s) => s + 1), ms);
    return () => clearTimeout(t);
  }, [step, inward, done, size]);

  const grow = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  const box = Math.min(width * 1.02, height * 0.5);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Page color={C.sky}>
      <View style={{ paddingTop: inset.top + 10, paddingHorizontal: 14, alignItems: 'flex-start' }}>
        <LinkBtn label="Close" onPress={close} />
      </View>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingHorizontal: 22, paddingBottom: inset.bottom + 20 }}>
        <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute' }, grow]}>
            <Svg width={box} height={box} viewBox="4 4 92 92">
              <Path d={BIG} fill={C.lilac} />
            </Svg>
          </Animated.View>
          <Pet width={box * 0.46} mood="sleepy" lidAt={done ? 0.1 : 0.82} />
        </View>
        <View style={{ alignItems: 'center', gap: 6, minHeight: 84 }}>
          <Txt v="title" style={{ fontSize: 30, lineHeight: 38, textAlign: 'center' }} accessibilityLiveRegion="polite">
            {done ? 'There you are' : inward ? 'Breathe in' : 'Breathe out'}
          </Txt>
          <Txt style={{ textAlign: 'center' }}>{done ? 'One quiet minute. That counts.' : step === 0 ? 'Follow the shape. If you feel dizzy, breathe normally.' : ' '}</Txt>
        </View>
        {done ? <Btn label="Back to the day" onPress={close} style={{ alignSelf: 'stretch' }} /> : <View style={{ height: 58 }} />}
      </View>
    </Page>
  );
}
