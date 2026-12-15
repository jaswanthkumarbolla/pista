import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useChat } from '../../components/Chat';
import { gaze } from '../../components/Gaze';
import { Jungle, PlantArt, leadMacro } from '../../components/Jungle';
import { MacroStrips } from '../../components/MacroStrips';
import { Page, TornEdge, useScreen } from '../../components/Page';
import { Trail } from '../../components/Trail';
import { Btn, Cut, LinkBtn, Txt } from '../../components/ui';
import { hardTime, isNow, patterns } from '../../lib/patterns';
import { dailyLine, greeting } from '../../lib/petLines';
import { bloom } from '../../lib/shapes';
import { dayKey, sum, useStore } from '../../lib/store';
import { C, MACROS } from '../../theme';

const SUN = bloom(12, 0.09);
const SAY = ['Two dosas. Well, one and a half.', 'Why do I want chips right now?', 'Today was a lot.'];

/** A paper layer with depth: it trails the page as you scroll and leans a little towards your finger or cursor. */
function Layer({ scroll, rise, by, lean, from, style, children }: { scroll: SharedValue<number>; rise: SharedValue<number>; by: number; lean: number; from: [number, number]; style: object; children: ReactNode }) {
  const { width, height } = useScreen();
  const px = useDerivedValue(() => withTiming(gaze.on.value > 0.1 ? gaze.x.value / width - 0.5 : 0, { duration: 500 }));
  const py = useDerivedValue(() => withTiming(gaze.on.value > 0.1 ? gaze.y.value / height - 0.5 : 0, { duration: 500 }));
  const move = useAnimatedStyle(() => {
    const away = 1 - rise.value;
    const x = Math.min(0.5, Math.max(-0.5, px.value));
    return { transform: [{ translateX: x * lean + from[0] * away }, { translateY: scroll.value * by + py.value * lean * 0.6 + from[1] * away }] };
  });
  return <Animated.View style={[{ position: 'absolute', pointerEvents: 'none' }, style, move]}>{children}</Animated.View>;
}

export default function Home() {
  const { profile, meals, moods, cravings } = useStore();
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const chat = useChat();
  const still = useReducedMotion();
  const scroll = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scroll.value = e.contentOffset.y;
  });
  const [lick, setLick] = useState(0);
  const [feet, setFeet] = useState<number[]>([]);
  const found = useMemo(() => patterns({ meals, moods, cravings }), [meals, moods, cravings]);

  // The scene puts itself together once: sun up, leaves in from the sides.
  const rise = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    rise.value = withTiming(1, { duration: 1300, easing: Easing.out(Easing.cubic) });
  }, [rise]);
  if (!profile) return null;

  const hour = new Date().getHours();
  const night = hour >= 20 || hour < 5;
  const today = meals.filter((m) => dayKey(m.at) === dayKey());
  const eaten = sum(today);
  const left = profile.target.kcal - eaten.kcal;
  const hard = hardTime(cravings);
  const early = isNow(hard);
  const ink = night ? C.paper : C.ink;
  const view = height - 66 - Math.max(8, inset.bottom);
  const hero = Math.max(540, view - 22);
  const line = early ? `${hard!.label} have been hard lately, so I came early.` : dailyLine();
  const ground = (i: number) => (e: LayoutChangeEvent) => {
    const { y, height: h } = e.nativeEvent.layout;
    const foot = Math.round(y + h);
    setFeet((f) => (f[i] === foot ? f : Object.assign([0, 0, 0, 0], f, { [i]: foot })));
  };
  const ready = feet.length === 4 && feet.every((f, i) => f > (feet[i - 1] ?? 0));

  return (
    <Page color={night ? C.night : C.lilac}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ backgroundColor: C.pistaPale }}>
        {/* 1. Hello */}
        <View onLayout={ground(0)} style={{ height: hero, backgroundColor: night ? C.night : C.lilac, overflow: 'hidden' }}>
          <Layer scroll={scroll} rise={rise} by={0.42} lean={-16} from={[0, 260]} style={{ left: width * 0.14, top: hero * 0.4 }}>
            <Svg width={width * 0.96} height={width * 0.96} viewBox="4 4 92 92">
              <Path d={SUN} fill={night ? C.lilac : C.marigold} />
            </Svg>
          </Layer>
          <Layer scroll={scroll} rise={rise} by={0.24} lean={-30} from={[-160, 40]} style={{ left: -46, bottom: -26 }}>
            <View style={{ transform: [{ rotate: '8deg' }] }}><PlantArt kind="protein" size={168} night={night} /></View>
          </Layer>
          <Layer scroll={scroll} rise={rise} by={0.24} lean={-30} from={[160, 40]} style={{ right: -62, bottom: -20 }}>
            <View style={{ transform: [{ rotate: '-12deg' }] }}><PlantArt kind="protein" size={142} night={night} /></View>
          </Layer>
          <View style={{ paddingTop: inset.top + 26, paddingHorizontal: 22, gap: 10 }}>
            <Txt v="bold" color={ink} style={{ fontSize: 20, lineHeight: 26 }}>{greeting(profile.name)}</Txt>
            <Txt v="title" color={ink} accessibilityRole="header" style={{ fontSize: line.length > 46 ? 31 : 36, lineHeight: line.length > 46 ? 40 : 46 }}>{line}</Txt>
            <View style={{ alignItems: 'flex-start', marginTop: 10 }}>
              {early ? (
                <Btn label="Sit with me" onPress={() => chat.open()} color={C.paper} textColor={C.ink} seed={1} />
              ) : (
                <Btn label="Show me your food" onPress={() => router.push('/scan')} color={night ? C.paper : C.ink} textColor={night ? C.ink : C.paper} seed={1} />
              )}
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Pet ${profile.petName}`} onPress={() => setLick((n) => n + 1)} style={{ position: 'absolute', left: width * 0.24, bottom: 60, width: width * 0.62, height: 190 }} />
        </View>

        {/* 2. Today */}
        <View onLayout={ground(1)} style={{ marginTop: -21 }}>
          <TornEdge width={width} />
          <View style={{ backgroundColor: C.paper, paddingTop: 40, paddingLeft: 22, paddingRight: 138, paddingBottom: 60, gap: 18 }}>
            <View>
              <Txt v="title" accessibilityRole="header" style={{ fontSize: 38, lineHeight: 46 }}>{Math.abs(left).toLocaleString('en-IN')}</Txt>
              <Txt v="bold">{left >= 0 ? 'calories left today' : 'past your plan. It happens.'}</Txt>
            </View>
            <MacroStrips eaten={eaten} target={profile.target} />
            <View style={{ alignItems: 'flex-start', marginLeft: -8 }}>
              <LinkBtn label={today.length ? 'See every food' : 'Open Food'} onPress={() => router.navigate('/food')} />
            </View>
          </View>
        </View>

        {/* 3. Say anything */}
        <View onLayout={ground(2)} style={{ marginTop: -21 }}>
          <TornEdge width={width} color={C.cobalt} />
          <View style={{ backgroundColor: C.cobalt, paddingTop: 124, paddingLeft: 122, paddingRight: 18, paddingBottom: 70, gap: 14 }}>
            <Txt v="title" color={C.paper} accessibilityRole="header" style={{ fontSize: found[0] ? 24 : 30, lineHeight: found[0] ? 32 : 38 }}>{found[0]?.text ?? 'Just tell me'}</Txt>
            <Txt color={C.paper}>{found[0] ? `${found[0].from}. Only a pattern, not a verdict.` : 'Food, cravings, a bad day. I work it out and keep track.'}</Txt>
            <View style={{ gap: 10, alignItems: 'flex-start' }}>
              {SAY.map((s, i) => (
                <Pressable key={s} accessibilityRole="button" onPress={() => chat.open({ write: s })} style={({ pressed }) => ({ paddingHorizontal: 16, paddingVertical: 12, marginLeft: i === 1 ? 18 : 0, transform: [{ rotate: pressed ? '-1.5deg' : '0deg' }] })}>
                  <Cut color={C.paper} seed={i} />
                  <Txt v="bold">{s}</Txt>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        {/* 4. The jungle */}
        <View onLayout={ground(3)} style={{ marginTop: -21 }}>
          <TornEdge width={width} color={C.pistaPale} />
          <View style={{ backgroundColor: C.pistaPale, paddingTop: 44 }}>
            <View style={{ paddingLeft: 122, paddingRight: 18, gap: 8 }}>
              <Txt v="title" accessibilityRole="header" style={{ fontSize: 28, lineHeight: 36 }}>{today.length ? 'You grew this today' : 'Nothing growing yet'}</Txt>
              <Txt>{today.length ? 'Every plate becomes a plant.' : 'Your first plate plants something here.'}</Txt>
              <View style={{ flexDirection: 'row', marginLeft: -8, gap: 6 }}>
                <LinkBtn label="My week" onPress={() => router.push('/me')} />
                <LinkBtn label="My plan" onPress={() => router.push('/plan')} />
              </View>
            </View>
            <Jungle width={width} height={290} meals={today} pet={false} />
          </View>
        </View>

        {ready && <Trail width={width} view={view} feet={feet} scroll={scroll} skins={['green', 'blue', 'amber', 'rose']} mood={night && hour !== 20 && hour !== 21 ? 'sleepy' : 'happy'} lick={lick} patches={today.map((m) => MACROS.find((x) => x.key === leadMacro(m))!.color)} />}
      </Animated.ScrollView>
    </Page>
  );
}
