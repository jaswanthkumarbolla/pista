import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Jungle, Postcard } from '../components/Jungle';
import { MOODS } from '../components/MoodEye';
import { Page, TornEdge, useScreen } from '../components/Page';
import { Hideout } from '../components/Hideout';
import { WeekChart } from '../components/WeekChart';
import { WeightLine } from '../components/WeightLine';
import { Btn, Cut, Field, LinkBtn, Txt } from '../components/ui';
import { patterns } from '../lib/patterns';
import { dayKey, useStore } from '../lib/store';
import { exampleWeek, noticed, weekOf, weekday } from '../lib/week';
import type { Goal } from '../lib/types';
import { C } from '../theme';
import { Initial } from '../components/Initial';

const GOAL: Record<Goal, string> = { lose: 'Losing some weight', muscle: 'Building muscle', steady: 'Staying where I am', energy: 'More energy', peace: 'Feeling better about food' };

/** You, your plan and your week, opened from the round button at the top of the tabs. */
export default function Me() {
  const store = useStore();
  const { profile } = store;
  const { width } = useScreen();
  const inset = useSafeAreaInsets();
  const { example: asked } = useLocalSearchParams<{ example?: string }>();
  const [example, setExample] = useState(!!asked);
  useEffect(() => {
    if (asked) setExample(true);
  }, [asked]);
  const [back, setBack] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [lick, setLick] = useState(0);
  const [kg, setKg] = useState('');
  const [showWeight, setShowWeight] = useState(profile?.goal !== 'peace');

  const data = useMemo(() => (example && profile ? exampleWeek(profile) : { ...store, back }), [example, profile, store, back]);
  const days = useMemo(() => weekOf(data.meals, data.moods, data.back), [data]);
  const why = useMemo(() => patterns(data), [data]);
  if (!profile) return null;

  const logged = days.filter((d) => d.meals.length);
  const day = days.find((d) => d.key === chosen) ?? days.find((d) => d.isToday && d.meals.length) ?? logged[logged.length - 1] ?? days.find((d) => d.isToday) ?? days[0];
  const mood = MOODS.find((m) => m.key === day.mood);
  const oldest = store.meals.reduce((t, m) => Math.min(t, m.at), Date.now());
  const hasOlder = !example && oldest < new Date(days[0].at).setHours(0, 0, 0, 0);
  const title = data.back === 0 ? 'Your week' : data.back === 1 ? 'Last week' : `Week of ${new Date(days[0].at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
  const move = (by: number) => {
    setBack(back + by);
    setChosen(null);
  };
  const pick = (key: string) => {
    setChosen(key);
    setLick((n) => n + 1);
  };

  const value = Number(kg.replace(',', '.'));
  const kgOk = kg.trim() !== '' && value >= 30 && value <= 300;
  const weights = data.weights;
  const card = (width - 44 - 6 * 6) / 7;
  const inner = width - 44;

  return (
    <Page color={C.sky}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ paddingTop: inset.top + 10, paddingHorizontal: 22, gap: 18 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -8 }}>
              <LinkBtn label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
              <LinkBtn label="Edit my plan" onPress={() => router.push('/plan')} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              <Initial name={profile.name} size={72} />
              <View style={{ flex: 1, gap: 2 }}>
                <Txt v="title" accessibilityRole="header" numberOfLines={2}>{profile.name || 'You'}</Txt>
                <Txt>{[GOAL[profile.goal], profile.diet].filter(Boolean).join('. ')}</Txt>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                [profile.target.kcal.toLocaleString('en-IN'), 'calories a day'],
                [`${profile.target.protein} g`, 'protein'],
                store.weights.length ? [`${store.weights[store.weights.length - 1].kg} kg`, 'last weighed'] : [`${profile.weightKg} kg`, 'when we met'],
              ].map(([big, small], i) => (
                <View key={small} style={{ flex: 1, padding: 12, minHeight: 78 }}>
                  <Cut color={[C.paper, C.lilacPale, C.pistaPale][i]} seed={i + 1} />
                  <Txt v="title" style={{ fontSize: 19, lineHeight: 25 }} numberOfLines={1} adjustsFontSizeToFit>{big}</Txt>
                  <Txt v="small">{small}</Txt>
                </View>
              ))}
            </View>
          </View>
          <View style={{ paddingTop: 30, paddingHorizontal: 22 }}>
            <View style={{ width: width * 0.56, minHeight: 118, gap: 4 }}>
              <Txt v="title" accessibilityRole="header">{example ? 'An example week' : title}</Txt>
              <Txt>
                {example ? 'Made-up meals, to show a full week.' : logged.length ? 'Every day becomes a picture.' : back ? 'Nothing logged. That is allowed.' : 'Your first plate starts the gallery.'}
              </Txt>
            </View>
            {/* The chosen day, framed, with Pista sitting on top of it */}
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 206 }}>
              <Hideout size={150} skin="blue" show={0.9} lick={lick} look="down" mood={mood?.key === 'tired' ? 'sleepy' : 'happy'} spots={[{ right: 32 }, { right: 64, flip: true }, { right: 46 }]} />
            </View>
            <View style={{ height: 214, padding: 9 }}>
              <Cut color={C.ink} seed={2} />
              <View style={{ flex: 1, backgroundColor: C.lilacPale, overflow: 'hidden' }}>
                <Jungle key={day.key} width={width - 62} height={206} meals={day.meals} pet={false} />
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, minHeight: 20 }}>
            {hasOlder && <LinkBtn label="Earlier" onPress={() => move(1)} />}
            {!example && back > 0 && <LinkBtn label="Later" onPress={() => move(-1)} />}
            {example && <LinkBtn label="Back to mine" onPress={() => { setExample(false); setChosen(null); }} />}
          </View>

          <View style={{ flexGrow: 1 }}>
            <TornEdge width={width} />
            <View style={{ flexGrow: 1, backgroundColor: C.paper, paddingHorizontal: 22, paddingTop: 8, paddingBottom: inset.bottom + 30, gap: 30 }}>
              <View style={{ gap: 14 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {days.map((d, i) => {
                    const on = d.key === day.key;
                    return (
                      <Pressable
                        key={d.key}
                        accessibilityRole="button"
                        disabled={d.future}
                        accessibilityState={{ selected: on, disabled: d.future }}
                        accessibilityLabel={`Visit ${weekday(d)}`}
                        onPress={() => pick(d.key)}
                        style={{ transform: [{ translateY: on ? -5 : 0 }, { rotate: on ? '0deg' : i % 2 ? '1.6deg' : '-1.6deg' }] }}>
                        <View style={{ width: card, height: 84, padding: 4, opacity: d.future ? 0.4 : 1 }}>
                          <Cut color={on ? C.ink : C.lilacPale} seed={i} />
                          <View style={{ flex: 1, backgroundColor: C.sky }}>{!d.future && <Postcard meals={d.meals} width={card - 8} height={76} />}</View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                <View>
                  <Txt v="title" style={{ fontSize: 22, lineHeight: 29 }}>{day.isToday ? 'Today' : weekday(day)}</Txt>
                  <Txt>
                    {day.meals.length
                      ? `${day.total.kcal.toLocaleString('en-IN')} calories from ${day.meals.length} ${day.meals.length === 1 ? 'meal' : 'meals'}, with ${Math.round(day.total.protein)} g protein, ${Math.round(day.total.carbs)} g carbs and ${Math.round(day.total.fat)} g fat.`
                      : 'Nothing logged. No picture, no problem.'}
                    {mood ? ` You felt ${mood.label.toLowerCase()}.` : ''}
                  </Txt>
                </View>
                {!example && logged.length < 3 && back === 0 && (
                  <Btn label="See an example week" color={C.sky} textColor={C.ink} seed={1} onPress={() => { setExample(true); setChosen(null); }} />
                )}
              </View>

              {logged.length > 0 && (
                <View style={{ gap: 14 }}>
                  <Txt v="title" style={{ fontSize: 20, lineHeight: 27 }} accessibilityRole="header">Calories and mood</Txt>
                  <WeekChart days={days} target={profile.target.kcal} picked={day.key} onPick={pick} />
                </View>
              )}

              {logged.length > 0 && (
                <View style={{ gap: 8 }}>
                  <Txt v="title" style={{ fontSize: 20, lineHeight: 27 }} accessibilityRole="header">What {profile.petName} noticed</Txt>
                  {why.map((p) => (
                    <View key={p.text}>
                      <Txt v="bold" style={{ fontSize: 20, lineHeight: 27 }}>{p.text}</Txt>
                      <Txt v="small" color={C.inkSoft}>{example ? 'Made up, to show how this works' : `${p.from}. Only a pattern, not a verdict`}</Txt>
                    </View>
                  ))}
                  {noticed(days, profile).map((t) => <Txt key={t}>{t}</Txt>)}
                </View>
              )}

              {showWeight ? (
                <View style={{ gap: 14 }}>
                  <Txt v="title" style={{ fontSize: 20, lineHeight: 27 }} accessibilityRole="header">Weight</Txt>
                  {weights.length > 0 && <WeightLine key={String(example)} weights={weights} width={inner} />}
                  <Txt color={C.inkSoft}>Bodies move a kilo or two from day to day. The slow drift is what counts.</Txt>
                  {!example && (
                    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 14 }}>
                      <Field label={weights.some((w) => dayKey(w.at) === dayKey()) ? 'Update today, kg' : 'Today, kg'} value={kg} onChangeText={setKg} keyboardType="decimal-pad" maxLength={5} />
                      <Btn label="Save" disabled={!kgOk} seed={2} onPress={() => { store.addWeight(Math.round(value * 10) / 10); setKg(''); }} />
                    </View>
                  )}
                </View>
              ) : (
                <View style={{ alignItems: 'flex-start' }}><LinkBtn label="Track weight too" onPress={() => setShowWeight(true)} /></View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}
