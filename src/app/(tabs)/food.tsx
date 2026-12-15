import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Hideout } from '../../components/Hideout';
import { PlantArt, leadMacro } from '../../components/Jungle';
import { MacroStrips } from '../../components/MacroStrips';
import { Page, TornEdge, useScreen } from '../../components/Page';
import { Btn, Cut, Txt } from '../../components/ui';
import { foodLine } from '../../lib/petLines';
import { rate } from '../../lib/rating';
import { dayKey, slotAt, sum, useStore } from '../../lib/store';
import { shouldNotCut } from '../../lib/targets';
import type { Slot } from '../../lib/types';
import { C } from '../../theme';

const SLOTS: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export default function Food() {
  const { profile, meals } = useStore();
  const { width } = useScreen();
  const inset = useSafeAreaInsets();
  if (!profile) return null;

  const today = meals.filter((m) => dayKey(m.at) === dayKey());
  const eaten = sum(today);
  const gentle = shouldNotCut(profile) || profile.goal === 'peace'; // no scores for someone mending things with food
  const left = profile.target.kcal - eaten.kcal;

  return (
    <Page color={C.pistaPale}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ height: inset.top + 176 }}>
          <View style={{ paddingTop: inset.top + 24, paddingLeft: 22, width: width * 0.56, gap: 4 }}>
            <Txt v="title" accessibilityRole="header">Food</Txt>
            <Txt>{foodLine({ eaten, target: profile.target, meals: today.length })}</Txt>
          </View>
          {/* Pista peeks over the edge of the sheet, eyeing your plate */}
          <Hideout size={236} skin="amber" show={0.64} mood="curious" look="down" spots={[{ right: -34 }, { right: -96 }, { right: -22, flip: true }]} />
        </View>
        <View style={{ marginTop: -14, flexGrow: 1 }}>
          <TornEdge width={width} />
          <View style={{ backgroundColor: C.paper, flexGrow: 1, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 30, gap: 28 }}>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label="Show you my food" onPress={() => router.push('/scan')} seed={1} style={{ flex: 1, paddingHorizontal: 8 }} />
              <Btn label="Find food nearby" onPress={() => router.navigate('/out')} color={C.marigold} textColor={C.ink} seed={3} style={{ flex: 1, paddingHorizontal: 8 }} />
            </View>

            <View style={{ gap: 14 }}>
              <View>
                <Txt v="title">{Math.abs(left).toLocaleString('en-IN')} {left >= 0 ? 'calories left' : 'past your plan'}</Txt>
                <Txt color={C.inkSoft}>{eaten.kcal.toLocaleString('en-IN')} eaten of {profile.target.kcal.toLocaleString('en-IN')}</Txt>
              </View>
              <MacroStrips eaten={eaten} target={profile.target} />
            </View>

            {SLOTS.map((slot) => ({ slot, list: today.filter((m) => (m.slot ?? slotAt(m.at)) === slot) }))
              .filter((g) => g.list.length)
              .map(({ slot, list }) => (
                <View key={slot} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <Txt v="title" style={{ fontSize: 20, lineHeight: 27 }} accessibilityRole="header">{slot[0].toUpperCase() + slot.slice(1)}</Txt>
                    <Txt color={C.inkSoft}>{sum(list).kcal.toLocaleString('en-IN')} cal</Txt>
                  </View>
                  {list.map((m) => {
                    const r = rate({ ...m, grams: m.items?.reduce((a, it) => a + it.grams, 0) || undefined });
                    return (
                      <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.dish}, ${m.kcal} calories. See each food`} onPress={() => router.push({ pathname: '/meal', params: { id: m.id } })} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, transform: [{ rotate: pressed ? '-0.6deg' : '0deg' }] })}>
                        <PlantArt kind={leadMacro(m)} size={30} />
                        <View style={{ flex: 1 }}>
                          <Txt v="bold">{m.dish}</Txt>
                          <Txt v="small" color={C.inkSoft}>{m.kcal} cal{m.sample ? ', sample plate' : ''}</Txt>
                          <Txt v="small" color={C.inkSoft}>{m.protein} g protein, {m.carbs} g carbs, {m.fat} g fat</Txt>
                        </View>
                        {r && !gentle && (
                          <View style={{ width: 46, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                            <Cut color={r.score >= 7.5 ? C.pista : r.score >= 5 ? C.marigold : C.lilac} seed={m.kcal} />
                            <Txt v="bold">{r.score.toFixed(1)}</Txt>
                          </View>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            {today.length > 0 && <Txt v="small" color={C.inkSoft}>Tap a meal to see every food in it.</Txt>}
          </View>
        </View>
      </ScrollView>
    </Page>
  );
}
