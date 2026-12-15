import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useChat } from '../components/Chat';
import { PlantArt, leadMacro } from '../components/Jungle';
import { Page, TornEdge, useScreen } from '../components/Page';
import { Btn, Chip, Cut, LinkBtn, Txt } from '../components/ui';
import { lookCloser } from '../lib/close';
import { rate, type Rating } from '../lib/rating';
import { slotAt, useStore } from '../lib/store';
import { shouldNotCut } from '../lib/targets';
import type { FoodItem, Macros, Note } from '../lib/types';
import { C } from '../theme';

const TILES = [
  { key: 'protein', label: 'Protein', color: C.cobalt, ink: C.paper },
  { key: 'carbs', label: 'Carbs', color: C.marigold, ink: C.ink },
  { key: 'fat', label: 'Fat', color: C.guava, ink: C.ink },
  { key: 'fiber', label: 'Fibre', color: C.pista, ink: C.ink },
] as const;
const tone = (score: number) => (score >= 7.5 ? C.pista : score >= 5 ? C.marigold : C.lilac);

export default function MealPage() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { profile, meals, updateMeal, removeMeal } = useStore();
  const { width } = useScreen();
  const inset = useSafeAreaInsets();
  const chat = useChat();
  const meal = meals.find((m) => m.id === id);
  const [on, setOn] = useState(-1); // which food the top shows, -1 for the whole plate
  const [oops, setOops] = useState('');
  const [attempt, setAttempt] = useState(0);
  const needs = !!meal && !meal.notes;

  useEffect(() => {
    if (!needs || !meal || !profile) return;
    const job = new AbortController();
    setOops('');
    lookCloser(meal, profile, job.signal)
      .then((got) => !job.signal.aborted && updateMeal(meal.id, got))
      .catch((e) => !job.signal.aborted && setOops(e instanceof Error && e.message.startsWith('I ') ? e.message : 'I could not look closer just now.'));
    return () => job.abort();
    // Once per meal, and again only when they ask.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needs, meal?.id, attempt]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/food'));
  if (!profile || !meal)
    return (
      <Page color={C.pistaPale}>
        <View style={{ paddingTop: inset.top + 10, paddingHorizontal: 22, gap: 14, alignItems: 'flex-start' }}>
          <LinkBtn label="Back" onPress={close} />
          <Txt v="title">That meal is gone</Txt>
        </View>
      </Page>
    );

  const items = meal.items ?? [];
  const one = items[on];
  const show: Macros = one ?? meal;
  const gentle = shouldNotCut(profile) || profile.goal === 'peace'; // words without a number
  const slot = meal.slot ?? slotAt(meal.at);

  return (
    <Page color={C.pistaPale}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: inset.top + 10, paddingHorizontal: 14 }}>
          <LinkBtn label="Back" onPress={close} />
          <LinkBtn label="Fix something" onPress={() => chat.open({ meal: meal.id })} />
        </View>
        <View style={{ paddingHorizontal: 22, paddingTop: 10, paddingBottom: 18, gap: 4 }}>
          <Txt v="title" accessibilityRole="header" style={{ fontSize: 29, lineHeight: 37 }}>{meal.dish}</Txt>
          <Txt>
            {slot[0].toUpperCase() + slot.slice(1)}, {new Date(meal.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            {meal.sample ? ', sample plate' : ''}
          </Txt>
        </View>

        <TornEdge width={width} />
        <View style={{ flexGrow: 1, backgroundColor: C.paper, paddingHorizontal: 22, paddingTop: 10, paddingBottom: inset.bottom + 30, gap: 26 }}>
          <View style={{ gap: 14 }}>
            {items.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -22 }} contentContainerStyle={{ paddingHorizontal: 22, gap: 8 }}>
                {[{ name: 'Whole plate' }, ...items].map((it, i) => (
                  <Chip key={`${it.name}${i}`} label={it.name} seed={i} on={on === i - 1} onPress={() => setOn(i - 1)} />
                ))}
              </ScrollView>
            )}
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }} accessible accessibilityLiveRegion="polite">
                <Txt v="big">{Math.round(show.kcal).toLocaleString('en-IN')}</Txt>
                <Txt v="bold" style={{ paddingBottom: 12 }}>calories</Txt>
              </View>
              <Txt color={C.inkSoft}>
                {one ? `${one.portion}, about ${one.grams} g. ${Math.round((one.kcal / Math.max(1, meal.kcal)) * 100)}% of this plate.` : `${Math.round((meal.kcal / profile.target.kcal) * 100)}% of your day.`}
              </Txt>
            </View>
            <MacroTiles of={show} />
          </View>

          <View style={{ gap: 18 }}>
            <Txt v="title" style={{ fontSize: 22, lineHeight: 29 }} accessibilityRole="header">{items.length === 1 ? 'A closer look' : 'Food by food'}</Txt>
            {items.map((it, i) => (
              <FoodCard key={`${it.name}${i}`} item={it} note={meal.notes?.[i]} seed={i} gentle={gentle} waiting={needs && !oops} />
            ))}
            {!items.length && !oops && <Txt color={C.inkSoft}>Taking this plate apart, gently.</Txt>}
            {!!oops && (
              <View style={{ alignItems: 'flex-start' }}>
                <Txt color={C.inkSoft}>{oops}</Txt>
                <LinkBtn label="Try again" onPress={() => setAttempt((n) => n + 1)} />
              </View>
            )}
            {items.length > 0 && <Txt v="small" color={C.inkSoft}>Estimates. {gentle ? 'The words come' : 'Ratings come'} from protein, fibre, balance and how filling the food is for its calories. Enjoying it counts too, I just cannot measure that.</Txt>}
          </View>
          <View style={{ gap: 4 }}>
            <Btn label="Ask Pista about this meal" color={C.lilacPale} textColor={C.ink} seed={2} onPress={() => chat.open({ meal: meal.id })} />
            <LinkBtn label="Remove this meal" color={C.inkSoft} onPress={() => { removeMeal(meal.id); close(); }} />
          </View>
        </View>
      </ScrollView>
    </Page>
  );
}

export function MacroTiles({ of }: { of: Macros }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {TILES.map(({ key, label, color, ink }, i) => (
        <View key={key} style={{ flex: 1, paddingHorizontal: 10, paddingVertical: 10 }} accessible accessibilityLabel={`${label}, ${Math.round(of[key])} grams`}>
          <Cut color={color} seed={i} />
          <Txt v="title" color={ink} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 19, lineHeight: 26 }}>{Math.round(of[key])}g</Txt>
          <Txt v="small" color={ink}>{label}</Txt>
        </View>
      ))}
    </View>
  );
}

function FoodCard({ item, note, seed, gentle, waiting }: { item: FoodItem; note?: Note; seed: number; gentle: boolean; waiting: boolean }) {
  const r = rate(item);
  return (
    <View style={{ padding: 18, gap: 14 }}>
      <Cut color={C.lilacPale} seed={seed} />
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <PlantArt kind={leadMacro(item)} size={22} />
            <Txt v="title" accessibilityRole="header" style={{ fontSize: 20, lineHeight: 27, flexShrink: 1 }}>{item.name}</Txt>
          </View>
          <Txt>{item.kcal} calories, {item.portion}</Txt>
          <Txt color={C.inkSoft}>{item.protein} g protein, {item.carbs} g carbs, {item.fat} g fat, {item.fiber} g fibre</Txt>
        </View>
        {r && !gentle && <Score r={r} seed={seed + 1} />}
      </View>
      {r && (
        <View style={{ gap: 10 }}>
          <Txt v="bold" style={{ fontSize: 19 }}>{r.word}</Txt>
          {!gentle &&
            r.parts.map((p, i) => (
              <View key={p.label} style={{ gap: 3 }} accessible accessibilityLabel={`${p.label}: ${p.says}`}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <Txt v="small" style={{ fontSize: 15 }}>{p.label}</Txt>
                  <Txt v="small" color={C.inkSoft} style={{ flexShrink: 1, textAlign: 'right' }}>{p.says}</Txt>
                </View>
                <View style={{ height: 10 }}>
                  <Cut color={C.paper} seed={i} />
                  <View style={{ height: 10, width: `${Math.max(4, p.share * 100)}%` }}>
                    <Cut color={C.ink} seed={i + 1} />
                  </View>
                </View>
              </View>
            ))}
        </View>
      )}
      {note ? (
        <View style={{ gap: 8 }}>
          <Txt>{note.about}</Txt>
          <Txt>{note.gives}</Txt>
          <Txt v="bold">{note.tip}</Txt>
          <Txt v="small" color={C.inkSoft}>Sugar {note.sugar} g, saturated fat {note.satFat} g, sodium {note.sodium} mg</Txt>
        </View>
      ) : (
        waiting && <Txt color={C.inkSoft}>Reading up on this one.</Txt>
      )}
    </View>
  );
}

function Score({ r, seed }: { r: Rating; seed: number }) {
  return (
    <View accessible accessibilityLabel={`Rated ${r.score} out of 10`} style={{ width: 70, height: 66, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '3deg' }] }}>
      <Cut color={tone(r.score)} seed={seed} />
      <Txt v="title" style={{ fontSize: 24, lineHeight: 30 }}>{r.score.toFixed(1)}</Txt>
      <Txt v="small">out of 10</Txt>
    </View>
  );
}
