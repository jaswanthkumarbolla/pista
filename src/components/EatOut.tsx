import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PlantArt, leadMacro } from './Jungle';
import { Page, TornEdge, useScreen } from './Page';
import { PaperMap } from './PaperMap';
import { Pet } from './Pet';
import { Btn, Cut, Field, LinkBtn, Txt } from './ui';
import { cuisineLabel, mealBudget, rankSpots, type Spot } from '../lib/dishes';
import { INSECURE, NearbyError, findPlaces, googleMapKey, locationWorks, readMenu, suggest, whereAmI, type Found, type Suggestion, type Where } from '../lib/nearby';
import { LIVE_MAP, LiveMap } from './LiveMap';
import { preparePhoto } from '../lib/analyze';
import { dayKey, sum, useStore } from '../lib/store';
import type { Menu, Place } from '../lib/types';
import { C } from '../theme';

type Phase = 'ask' | 'find' | 'list' | 'oops';
type MenuState = { busy?: boolean; photo?: boolean; error?: string; menu?: Menu };

const WAITING = ['Sniffing around', 'Reading the neighbourhood', 'Checking every corner', 'The map is slow today, still looking'];

/** Walking directions in Google Maps: the app if it is installed, the website if not. */
const directions = (p: Place) => {
  const id = p.id.startsWith('g/') ? `&destination_place_id=${p.id.slice(2)}` : '';
  const url = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}${id}&travelmode=walking`;
  Linking.openURL(url).catch(() => {});
};

const facts = (s: Spot) =>
  [
    s.rating ? `${s.rating.toFixed(1)} stars${s.ratings ? ` (${s.ratings.toLocaleString('en-IN')})` : ''}` : '',
    s.openNow === true ? 'open now' : s.openNow === false ? 'closed now' : '',
    s.price ? '₹'.repeat(s.price) : '',
  ].filter(Boolean).join(', ');

/** Eat out: the third tab. Finds food within walking distance that fits the rest of the day. */
export function EatOut() {
  const { profile, meals, addMeal } = useStore();
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const job = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<Phase>('ask');
  const [typing, setTyping] = useState(!locationWorks());
  const [area, setArea] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [found, setFound] = useState<Found>();
  const [oops, setOops] = useState('');
  const [tick, setTick] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [menus, setMenus] = useState<Record<string, MenuState>>({});
  const [ideas, setIdeas] = useState<Suggestion[]>([]);
  const [mapKey, setMapKey] = useState<string | null>(null);
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(null);
  const insecure = !locationWorks();

  useEffect(() => {
    if (LIVE_MAP) googleMapKey().then(setMapKey);
  }, []);

  // Suggestions while typing: towns, localities, districts. Waits for a pause so it does not ask on every letter.
  useEffect(() => {
    const words = area.trim();
    if (words.length < 3) return setIdeas([]);
    const stop = new AbortController();
    const t = setTimeout(() => {
      suggest(words, found, stop.signal).then(setIdeas).catch(() => {});
    }, 350);
    return () => {
      clearTimeout(t);
      stop.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area]);

  const search = useCallback(async (where: () => Promise<Where>) => {
    job.current?.abort();
    const mine = new AbortController();
    job.current = mine;
    setTick(0);
    setPicked(null);
    setPin(null);
    setIdeas([]);
    setPhase('find');
    try {
      const at = await where();
      const f = await findPlaces(at, mine.signal);
      if (mine.signal.aborted) return;
      setFound(f);
      setPhase('list');
    } catch (e) {
      if (mine.signal.aborted) return;
      setOops(e instanceof NearbyError ? e.message : 'I could not get your location. Check that location is on, or type an area.');
      setTyping(true);
      setPhase('oops');
    }
  }, []);

  const useMine = async () => {
    if (insecure) {
      setOops(INSECURE);
      setTyping(true);
      setPhase('oops');
      return;
    }
    const p = await Location.requestForegroundPermissionsAsync().catch(() => null);
    if (!p?.granted) {
      setBlocked(true);
      setTyping(true);
      return;
    }
    search(whereAmI);
  };

  // Already said yes before? Then go straight to the food.
  useEffect(() => {
    Location.getForegroundPermissionsAsync()
      .then((p) => {
        if (p.granted && locationWorks()) search(whereAmI);
      })
      .catch(() => {});
    return () => job.current?.abort();
  }, [search]);

  // Opening a place reads its own website's menu straight away, if it lists one.
  useEffect(() => {
    const s = spots.find((x) => x.id === picked);
    if (s?.website && !menus[s.id]) askMenu(s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  useEffect(() => {
    if (phase !== 'find') return;
    const t = setInterval(() => setTick((n) => n + 1), 4000);
    return () => clearInterval(t);
  }, [phase]);

  const eaten = useMemo(() => sum(meals.filter((m) => dayKey(m.at) === dayKey())), [meals]);
  const budget = profile ? mealBudget(profile, eaten) : 0;
  // The best fits, then shown closest first, the way a "near me" search would.
  const spots = useMemo(() => (profile && found ? rankSpots(found.places, profile, eaten, budget).sort((a, b) => a.meters - b.meters) : []), [profile, found, eaten, budget]);
  if (!profile) return null;

  const goArea = () => area.trim().length > 1 && search(async () => ({ area: area.trim() }));
  const eat = (dish: { name: string; kcal: number; protein: number; carbs: number; fat: number }, at: Spot) => {
    addMeal({ dish: `${dish.name}, ${at.name}`, cuisine: cuisineLabel(at), kcal: dish.kcal, protein: dish.protein, carbs: dish.carbs, fat: dish.fat, fiber: 0 });
    router.navigate('/food');
  };
  const askMenu = async (p: Spot, photo?: string) => {
    setMenus((m) => ({ ...m, [p.id]: { busy: true, photo: !!photo } }));
    try {
      const menu = await readMenu(p, found?.label ?? '', profile, budget, profile.target.protein - eaten.protein, photo);
      setMenus((m) => ({ ...m, [p.id]: { menu } }));
    } catch (e) {
      setMenus((m) => ({ ...m, [p.id]: { error: e instanceof NearbyError ? e.message : 'That did not work. Try again.' } }));
    }
  };

  /** At the counter with no menu online: photograph the board or card, and Pista reads it. */
  const snapMenu = async (p: Spot) => {
    if (Platform.OS !== 'web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return;
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }).catch(() => null);
    const a = r && !r.canceled ? r.assets[0] : undefined;
    if (!a) return;
    try {
      const photo = await preparePhoto(a.uri, a.width, a.height);
      askMenu(p, photo.data);
    } catch {
      setMenus((m) => ({ ...m, [p.id]: { error: 'That photo could not be opened. Try again.' } }));
    }
  };

  const areaForm = (
    <View style={{ gap: 14 }}>
      <Field label="Area, town or district" value={area} onChangeText={setArea} placeholder="Gajuwaka, Visakhapatnam" returnKeyType="search" onSubmitEditing={goArea} maxLength={100} autoCorrect={false} style={{ flexGrow: 0, flexBasis: 'auto' }} />
      {ideas.length > 0 && (
        <View accessibilityRole="list" style={{ marginTop: -6 }}>
          {ideas.map((x, i) => (
            <Pressable
              key={`${x.label}${i}`}
              accessibilityRole="button"
              accessibilityLabel={`Look in ${x.label}`}
              onPress={() => {
                setArea(x.label);
                search(async () => ({ lat: x.lat, lon: x.lon, label: x.label }));
              }}
              style={({ pressed }) => ({ paddingVertical: 10, paddingHorizontal: 4, borderBottomWidth: 2, borderColor: C.lilacPale, backgroundColor: pressed ? C.lilacPale : 'transparent' })}>
              <Txt v="bold" numberOfLines={1}>{x.label.split(', ')[0]}</Txt>
              <Txt v="small" color={C.inkSoft} numberOfLines={1}>{x.label.split(', ').slice(1).join(', ') || x.kind}</Txt>
            </Pressable>
          ))}
        </View>
      )}
      <Btn label="Look there" onPress={goArea} disabled={area.trim().length < 2} seed={2} />
    </View>
  );
  const top = (
    <View style={{ flexDirection: 'row', justifyContent: 'flex-start', paddingTop: inset.top + 10, paddingHorizontal: 14, minHeight: inset.top + 60 }}>
      <LinkBtn label="Somewhere else" onPress={() => { setTyping(true); setPhase('ask'); }} />
      <LinkBtn label="Look again" onPress={() => search(whereAmI)} />
    </View>
  );

  if (phase !== 'list')
    return (
      <Page color={C.marigold}>
        <View style={{ height: inset.top + Math.min(270, height * 0.34) }}>
          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: inset.top + 24, backgroundColor: C.ink }} />
          <View style={{ position: 'absolute', top: inset.top + 4, left: 10, transform: [{ rotate: '180deg' }] }}>
            <Pet width={Math.min(260, height * 0.32)} mood="curious" lick={phase === 'find' ? tick : 0} look="up" hanging />
          </View>
        </View>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, padding: 22, paddingBottom: inset.bottom + 30, gap: 20 }}>
            {phase === 'find' ? (
              <View style={{ gap: 6, minHeight: 110 }}>
                <Txt v="title" accessibilityLiveRegion="polite">{WAITING[Math.min(tick, WAITING.length - 1)]}</Txt>
                <Txt>The first look at a new area can take up to a minute. After that it is quick.</Txt>
              </View>
            ) : (
              <>
                <View style={{ gap: 6 }}>
                  <Txt v="title" accessibilityRole="header">{phase === 'oops' ? 'No luck yet' : 'Eating out?'}</Txt>
                  <Txt>
                    {phase === 'oops' ? oops : insecure ? 'Type your area, town or district. I will show the closest places, and you can drag the pin to exactly where you are.' : blocked ? 'I cannot see where you are. Type an area, or turn on location in your settings.' : 'I will find places within walking distance, and the dishes there that fit the rest of your day.'}
                  </Txt>
                </View>
                {typing || phase === 'oops' ? areaForm : <Btn label="Use my location" onPress={useMine} />}
                {typing || phase === 'oops' ? <LinkBtn label="Use my location" onPress={useMine} /> : <LinkBtn label="Type an area instead" onPress={() => setTyping(true)} />}
                <Txt v="small">Your spot goes to Google Maps to find the closest places, and stays out of your history. Directions open in Google Maps.</Txt>
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </Page>
    );

  const left = profile.target.kcal - eaten.kcal;
  return (
    <Page color={C.marigold}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {top}
        <View style={{ paddingHorizontal: 22, gap: 4, paddingBottom: 10 }}>
          <Txt v="title" accessibilityRole="header">
            {spots.length ? `Around ${budget} calories would fit` : 'Nothing that fits here'}
          </Txt>
          <Txt>
            {!spots.length
              ? 'The map knows no place nearby that matches how you eat. Try another area.'
              : left > 0
                ? `You have ${left.toLocaleString('en-IN')} left today. These are the best bets${found?.label ? ` in ${found.label}` : ' near you'}.`
                : 'You are past your plan, and you can still eat. Here are some lighter plates.'}
          </Txt>
        </View>
        {spots.length > 0 && found && (
          LIVE_MAP && mapKey ? (
            <View style={{ marginHorizontal: 14, padding: 6 }}>
              <Cut color={C.ink} seed={4} />
              <LiveMap width={width - 40} height={Math.min(340, height * 0.42)} apiKey={mapKey} here={pin ?? found} spots={spots} picked={picked} onPick={(id) => setPicked(id === picked ? null : id)} onMove={setPin} />
              {pin ? (
                <View style={{ position: 'absolute', left: 18, right: 18, bottom: 18 }}>
                  <Btn label="Look around the pin" onPress={() => search(async () => ({ lat: pin.lat, lon: pin.lon, label: 'the pin you dropped' }))} seed={5} />
                </View>
              ) : (
                <View pointerEvents="none" style={{ position: 'absolute', left: 14, top: 14, backgroundColor: C.paper, paddingHorizontal: 8, paddingVertical: 3, transform: [{ rotate: '-2deg' }] }}>
                  <Txt v="small" style={{ fontSize: 13 }}>Not quite you? Drag the eye or tap the map.</Txt>
                </View>
              )}
            </View>
          ) : (
            <PaperMap width={width} height={Math.min(300, height * 0.36)} spots={spots} here={found} picked={picked} onPick={(id) => setPicked(id === picked ? null : id)} />
          )
        )}
        <View style={{ flexGrow: 1, marginTop: 8 }}>
          <TornEdge width={width} />
          <View style={{ flexGrow: 1, backgroundColor: C.paper, paddingHorizontal: 22, paddingTop: 6, paddingBottom: inset.bottom + 30, gap: 6 }}>
            {spots.length === 0 && areaForm}
            {spots.map((s, i) => ({ s, n: i + 1 })).sort((a, b) => Number(b.s.id === picked) - Number(a.s.id === picked)).map(({ s, n }) => {
              const open = s.id === picked;
              const m = menus[s.id];
              const real = m?.menu?.found ? m.menu.dishes : null;
              return (
                <View key={s.id} style={{ paddingVertical: 8, gap: 10 }}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${s.name}, details`} onPress={() => setPicked(open ? null : s.id)} style={{ flexDirection: 'row', gap: 14 }}>
                    {s.photo && !open ? (
                      <View style={{ width: 72, height: 72, padding: 4 }}>
                        <Cut color={C.ink} seed={n} />
                        <View style={{ flex: 1 }}><Image source={{ uri: s.photo.url }} style={{ flex: 1 }} resizeMode="cover" accessibilityIgnoresInvertColors accessible={false} /></View>
                        <View style={{ position: 'absolute', left: -6, top: -6, minWidth: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}>
                          <Cut color={C.marigold} seed={n + 1} />
                          <Txt v="bold" style={{ fontSize: 14, lineHeight: 18 }}>{n}</Txt>
                        </View>
                      </View>
                    ) : (
                      <Txt v="title" color={open ? C.ink : C.cobalt} style={{ width: 34, fontSize: 22 }}>{n}</Txt>
                    )}
                    <View style={{ flex: 1 }}>
                      <Txt v="bold" style={{ fontSize: 19, lineHeight: 25 }}>{s.name}</Txt>
                      <Txt v="small" color={C.inkSoft}>{cuisineLabel(s)}, about {s.minutes} min walk</Txt>
                      {!!facts(s) && <Txt v="small" color={s.openNow === false ? C.guava : C.ink}>{facts(s)}</Txt>}
                      {!open && (menus[s.id]?.menu?.found ? (
                        <Txt style={{ marginTop: 3 }}>From their menu: {menus[s.id]!.menu!.dishes[0].name}, about {menus[s.id]!.menu!.dishes[0].kcal} cal</Txt>
                      ) : s.summary ? (
                        <Txt v="small" style={{ marginTop: 3 }} numberOfLines={2}>{s.summary.text}</Txt>
                      ) : null)}
                    </View>
                  </Pressable>
                  {open && (
                    <View style={{ gap: 12, paddingBottom: 12 }}>
                      {s.photo && (
                        <View style={{ height: Math.min(220, width * 0.5), padding: 6 }}>
                          <Cut color={C.ink} seed={n} />
                          <View style={{ flex: 1 }}><Image source={{ uri: s.photo.url }} style={{ flex: 1 }} resizeMode="cover" accessibilityLabel={`A photo of ${s.name}`} /></View>
                          {!!s.photo.by && (
                            <View style={{ position: 'absolute', right: 10, bottom: 10, backgroundColor: C.ink, paddingHorizontal: 8, paddingVertical: 2 }}>
                              <Txt v="small" color={C.paper} style={{ fontSize: 12 }}>Photo: {s.photo.by}</Txt>
                            </View>
                          )}
                        </View>
                      )}
                      {s.summary && (
                        <Txt v="small" color={C.inkSoft}>
                          {s.summary.text}
                          {s.summary.ai ? ' (Summarized with Gemini, from Google Maps)' : ' (Google Maps)'}
                        </Txt>
                      )}
                      {m?.busy ? (
                        <Txt v="bold">{m.photo ? 'Reading the menu in your photo…' : `Reading the menu on ${s.name}'s website…`}</Txt>
                      ) : real ? (
                        <Txt v="small" color={C.inkSoft}>{m!.menu!.note}</Txt>
                      ) : (
                        <View style={{ padding: 14, gap: 4 }}>
                          <Cut color={C.lilacPale} seed={s.name.length} />
                          <Txt v="bold">No menu to go on</Txt>
                          <Txt>
                            {m?.menu && !m.menu.found
                              ? `${m.menu.note} So I will not guess what to order here.`
                              : `${s.name} has no menu on Google Maps${s.website ? '' : ' and no website'}, so I cannot tell you what they serve or what to order.`}
                          </Txt>
                          <Txt v="small">At the counter? Photograph their menu and I will pick what fits your day.</Txt>
                        </View>
                      )}
                      {(real ?? []).map((x) => (
                        <View key={x.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <View style={{ width: 28, alignItems: 'center' }}><PlantArt kind={leadMacro(x)} size={26} /></View>
                          <View style={{ flex: 1 }}>
                            <Txt v="bold">{x.name}</Txt>
                            <Txt v="small" color={C.inkSoft}>
                              {'basis' in x && x.basis === 'published' ? '' : 'About '}{x.kcal} cal, {x.protein} g protein{'basis' in x && x.basis === 'published' ? ', from their menu' : ''}
                            </Txt>
                            {!!x.tip && <Txt v="small">{x.tip}</Txt>}
                          </View>
                          <Pressable accessibilityRole="button" accessibilityLabel={`I ate ${x.name}`} onPress={() => eat(x, s)} style={{ minHeight: 46, justifyContent: 'center', paddingHorizontal: 14 }}>
                            <Cut color={C.pista} seed={x.kcal % 4} />
                            <Txt v="bold">I ate this</Txt>
                          </Pressable>
                        </View>
                      ))}
                      {!!profile.avoid && <Txt v="small">You avoid {profile.avoid}. Please check with the staff, I can miss ingredients.</Txt>}
                      {s.hours && <Txt v="small" color={C.inkSoft}>Listed hours: {s.hours}</Txt>}
                      {m?.error && <Txt>{m.error}</Txt>}
                      {!real && !m?.busy && <Btn label="Photograph their menu" onPress={() => snapMenu(s)} color={C.marigold} textColor={C.ink} seed={6} />}
                      <Btn label="Walk there" onPress={() => directions(s)} seed={1} />
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        {!!s.mapsUrl && <Btn label="Google Maps" onPress={() => Linking.openURL(s.mapsUrl!).catch(() => {})} color={C.lilacPale} textColor={C.ink} seed={3} style={{ flex: 1, paddingHorizontal: 8 }} />}
                        {!real && !!s.website && !!m?.error && <Btn label="Try their website again" onPress={() => askMenu(s)} color={C.lilacPale} textColor={C.ink} seed={2} style={{ flex: 1, paddingHorizontal: 8 }} />}
                        {real && !!m?.menu?.sourceUrl && <Btn label="See the source" onPress={() => Linking.openURL(m.menu!.sourceUrl).catch(() => {})} color={C.lilacPale} textColor={C.ink} seed={2} style={{ flex: 1, paddingHorizontal: 8 }} />}
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
            {spots.length > 0 && (
              <Txt v="small" color={C.inkSoft} style={{ marginTop: 10 }}>
                {spots.some((x) => x.source === 'google') ? 'Places and photos from Google Maps.' : 'Places from OpenStreetMap contributors.'} Check they are open before you walk.
              </Txt>
            )}
          </View>
        </View>
      </ScrollView>
    </Page>
  );
}
