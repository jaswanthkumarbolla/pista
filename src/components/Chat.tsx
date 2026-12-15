import * as Haptics from 'expo-haptics';
import { router, type Href } from 'expo-router';
import * as Speech from 'expo-speech';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, SlideInDown, SlideOutDown, FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { ChatError, chat, onTheTable, type Reply } from '../lib/chat';
import { instant, moodReply } from '../lib/instant';
import { useEar } from '../lib/ear';
import { UNSAFE_REPLY, helpLines, soundsUnsafe } from '../lib/help';
import { patterns } from '../lib/patterns';
import { dayKey, sum, useStore } from '../lib/store';
import type { Draft, Meal, Turn } from '../lib/types';
import { C, F } from '../theme';
import { MOODS, MoodEye } from './MoodEye';
import { TornEdge, useScreen } from './Page';
import { Pet } from './Pet';
import { Btn, Chip, Cut, LinkBtn, Txt } from './ui';

type Opening = { /** Put in the box, ready to send or change. */ write?: string; /** Opened from this logged meal. */ meal?: string };
const Ctx = createContext<{ open: (o?: Opening) => void }>({ open: () => {} });
export const useChat = () => useContext(Ctx);

/** Pista is one tap away from everywhere. The chat slides over whatever is on screen and leaves it as it was. */
export function ChatProvider({ children }: { children: ReactNode }) {
  const [opening, setOpening] = useState<Opening | null>(null);
  const value = useMemo(() => ({ open: (o: Opening = {}) => setOpening(o) }), []);
  const close = useCallback(() => setOpening(null), []);
  return (
    <Ctx.Provider value={value}>
      {children}
      {opening && <Sheet opening={opening} close={close} />}
    </Ctx.Provider>
  );
}

const buzz = () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
const DOORS: Record<NonNullable<Turn['door']>, { label: string; to: Href }> = {
  breathe: { label: 'Breathe for a minute', to: '/breathe' },
  nearby: { label: 'Find food nearby', to: '/out' },
  week: { label: 'See my week', to: '/me' },
  scan: { label: 'Take a photo', to: '/scan' },
};
const STARTERS = ['I am craving something', 'What should I eat?', 'Log what I just ate'];
const ABOUT_MEAL = ['What do you think of this?', 'I ate less than that', 'How do I make it more filling?'];

// In a browser, leaving animations break when the page changes at the same moment, so the sheet just closes there.
const fadeAway = Platform.OS === 'web' ? undefined : FadeOut.duration(180);
const slideAway = Platform.OS === 'web' ? undefined : SlideOutDown.duration(220);

function Sheet({ opening, close }: { opening: Opening; close: () => void }) {
  const store = useStore();
  const { profile, meals, moods, cravings, talks, voice } = store;
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const job = useRef<AbortController | null>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const aloud = useRef(false);
  const [text, setText] = useState(opening.write ?? '');
  const [asked, setAsked] = useState('');
  const [oops, setOops] = useState('');
  const [unsafe, setUnsafe] = useState(false);
  const [talking, setTalking] = useState(false);
  const [lick, setLick] = useState(0);
  const [tall, setTall] = useState(48);
  const [writing, setWriting] = useState('');

  const hush = () => {
    Speech.stop().catch(() => {});
    setTalking(false);
  };
  useEffect(() => {
    const back = BackHandler.addEventListener?.('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => {
      back?.remove();
      job.current?.abort();
      Speech.stop().catch(() => {});
    };
  }, [close]);

  const speak = (say: string, lang?: string) => {
    if (!voice || !aloud.current) return;
    const quiet = () => setTalking(false);
    Speech.speak(say, { language: lang, pitch: 1.2, rate: 0.95, onStart: () => setTalking(true), onDone: quiet, onStopped: quiet, onError: quiet });
  };

  /** Adds or corrects the meal, and returns what is needed to undo it. */
  const save = (d: Draft): Pick<Turn, 'mealId' | 'before'> => {
    const t = sum(d.items);
    const body = { dish: d.dish, slot: d.slot, items: d.items, kcal: t.kcal, protein: t.protein, carbs: t.carbs, fat: t.fat, fiber: t.fiber };
    const old = d.target ? meals.find((m) => m.id === d.target) : undefined;
    if (!old) return { mealId: store.addMeal({ ...body, cuisine: d.cuisine }) };
    store.updateMeal(old.id, { ...body, cuisine: d.cuisine || old.cuisine, notes: undefined, sample: undefined });
    return { mealId: old.id, before: old };
  };

  const act = (r: Reply, said: string) => {
    const turn: Turn = { at: Date.now(), you: said, pista: r.say };
    if (r.door !== 'none') turn.door = r.door;
    if (r.mood) {
      turn.mood = r.mood;
      store.setMood(r.mood);
    }
    if (r.craving) store.addCraving({ at: turn.at, ...r.craving });
    if (r.meal?.action === 'remove') {
      const gone = meals.find((m) => m.id === (r.meal as { target: string }).target);
      if (gone) {
        store.removeMeal(gone.id);
        turn.before = gone;
      }
    } else if (r.meal) {
      const { action, target, ...rest } = r.meal;
      turn.draft = { ...rest, target: target || undefined };
      if (action === 'log') {
        Object.assign(turn, save(turn.draft));
        setLick((n) => n + 1);
      }
    }
    store.addTalk(turn);
  };

  const send = async (raw: string) => {
    const say = raw.trim().slice(0, 600);
    if (!say || !profile) return;
    job.current?.abort();
    const mine = new AbortController();
    job.current = mine;
    buzz();
    hush();
    setText('');
    setOops('');
    setAsked(say);
    setWriting('');
    if (soundsUnsafe(say)) {
      // Too private for a free AI service that people may review. Answered here, never sent and never saved.
      setUnsafe(true);
      speak(UNSAFE_REPLY, 'en');
      return;
    }
    setUnsafe(false);
    // Simple things are answered on the phone at once: hello, thanks, and "yes, log it".
    const quick = instant(say, onTheTable(talks));
    if (quick) {
      act(quick, say);
      setAsked('');
      speak(quick.say, quick.lang);
      return;
    }
    let spoken = false;
    try {
      const r = await chat({
        say, talks, profile, meals, moods, viewing: opening.meal, pattern: patterns({ meals, moods, cravings })[0]?.text, signal: mine.signal,
        onWords: (w) => !mine.signal.aborted && setWriting(w),
        onSaid: (w) => {
          // The language tag comes after the sentence, so only plain Latin-script sentences are spoken this early.
          if (mine.signal.aborted || /[^\u0000-\u024F\u2018-\u201D\u2013\u2014\u2026]/.test(w)) return;
          spoken = true;
          speak(w);
        },
      });
      if (mine.signal.aborted) return;
      setUnsafe(r.help);
      act(r, say);
      setAsked('');
      setWriting('');
      if (!spoken) speak(r.say, r.lang);
    } catch (e) {
      if (mine.signal.aborted) return;
      setAsked('');
      setWriting('');
      setOops(e instanceof ChatError ? e.message : 'Something got tangled. Try again in a moment.');
      setText(say); // keep their words, so trying again costs one tap
    }
  };
  const ear = useEar((heard) => {
    aloud.current = true;
    send(heard);
  }, setOops);
  if (!profile) return null;

  const thinking = !!asked && !unsafe;
  const recent = talks.filter((t) => dayKey(t.at) === dayKey()).slice(-12);
  const fresh = !recent.length && !asked;
  const seen = opening.meal ? meals.find((m) => m.id === opening.meal) : undefined;
  const pet = Math.min(170, width * 0.42);
  const go = (to: Href) => {
    close();
    router.push(to);
  };
  const typed = (t: string) => {
    aloud.current = false;
    send(t);
  };

  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'flex-end', zIndex: 10 }]} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(200)} exiting={fadeAway} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(44,23,70,0.55)' }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close chat" onPress={close} style={{ flex: 1 }} />
      </Animated.View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width, pointerEvents: 'box-none' }}>
        <Animated.View entering={SlideInDown.duration(380)} exiting={slideAway} style={{ width, height: Math.min(height - inset.top - 70, height * 0.84), paddingTop: pet * 0.62, pointerEvents: 'box-none' }}>
          {/* He stands on the edge of his own chat. */}
          <View style={{ position: 'absolute', top: 0, left: 20, pointerEvents: 'none' }}>
            <Pet width={pet} skin="rose" talking={talking} lick={lick} mood={unsafe ? 'sleepy' : thinking || ear.listening ? 'curious' : 'happy'} look={thinking ? 'up' : 'down'} />
          </View>
          <TornEdge width={width} />
          <View style={{ flex: 1, backgroundColor: C.paper }}>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, marginTop: -6 }}>
              {ear.canHear && <LinkBtn label={voice ? 'Voice on' : 'Voice off'} color={C.inkSoft} onPress={() => { hush(); store.setVoice(!voice); }} />}
              <LinkBtn label="Close" onPress={close} />
            </View>
            <ScrollView ref={list} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} onContentSizeChange={() => list.current?.scrollToEnd({ animated: !fresh })} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 18, paddingVertical: 10, gap: 14 }}>
              {fresh && !seen && (
                <View style={{ gap: 18, paddingHorizontal: 4 }}>
                  <View style={{ gap: 6 }}>
                    <Txt v="title" accessibilityRole="header">I am all ears. Well, eyes.</Txt>
                    <Txt>Tell me what you ate, what you are craving, or how today is going. I will keep track.</Txt>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    {MOODS.map((m) => (
                      <Pressable key={m.key} accessibilityRole="button" accessibilityLabel={`Feeling ${m.label.toLowerCase()}`} onPress={() => { aloud.current = false; hush(); act(moodReply(m.key), `I am feeling ${m.label.toLowerCase()} today`); }} style={({ pressed }) => ({ alignItems: 'center', gap: 4, transform: [{ scale: pressed ? 0.92 : 1 }] })}>
                        <MoodEye lid={m.lid} color={m.color} size={50} />
                        <Txt v="small">{m.label}</Txt>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              {recent.map((t) => (
                <Exchange key={t.at} t={t} meals={meals} onSave={() => { if (!t.draft) return; store.changeTalk(t.at, { ...save(t.draft), undone: false }); setLick((n) => n + 1); buzz(); }} onUndo={() => {
                  if (t.before) store.restoreMeal(t.before);
                  else if (t.mealId) store.removeMeal(t.mealId);
                  store.changeTalk(t.at, { mealId: undefined, before: undefined, undone: true });
                }} go={go} />
              ))}
              {!!asked && <Said>{asked}</Said>}
              {thinking && (writing ? <Says>{writing}</Says> : <Dots />)}
              {unsafe && (
                <View style={{ gap: 10 }} accessibilityRole="alert">
                  {!!asked && <Says>{UNSAFE_REPLY}</Says>}
                  {helpLines().map((l, i) => (
                    <Btn key={l.url} label={l.label} seed={i + 1} color={i ? C.lilacPale : C.ink} textColor={i ? C.ink : C.paper} onPress={() => Linking.openURL(l.url).catch(() => setOops(`Please dial it yourself: ${l.label}`))} />
                  ))}
                </View>
              )}
              {!!oops && <Txt accessibilityLiveRegion="polite">{oops}</Txt>}
              {seen && !asked && <Txt color={C.inkSoft}>About your {seen.slot ?? 'meal'}: {seen.dish}</Txt>}
              {(fresh || seen) && !asked && !text && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(seen ? ABOUT_MEAL : STARTERS).map((s, i) => (
                    <Chip key={s} label={s} on={false} seed={i} onPress={() => typed(s)} />
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: Math.max(14, inset.bottom), gap: 8 }}>
              {fresh && (
                <Txt v="small" color={C.inkSoft}>
                  Google answers, and people there may read it. Leave out private details.
                </Txt>
              )}
              {ear.listening ? (
                <View style={{ gap: 8 }}>
                  <Txt v="bold" accessibilityLiveRegion="polite" numberOfLines={3}>{ear.words || 'I am listening.'}</Txt>
                  <Btn label="Done talking" color={C.guava} textColor={C.ink} seed={2} onPress={ear.stop} />
                </View>
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel="Take a photo of your food" onPress={() => go('/scan')} style={{ width: 52, height: 56, alignItems: 'center', justifyContent: 'center' }}>
                    <Cut color={C.pistaPale} seed={1} />
                    <View>
                    <Svg width={28} height={28} viewBox="0 0 64 64">
                      <Path d="M4 18 H18 L24 9 H40 L46 18 H60 V54 H4 Z" fill={C.pistaDeep} />
                      <Circle cx={32} cy={35} r={12} fill={C.paper} />
                    </Svg>
                    </View>
                  </Pressable>
                  <View style={{ flex: 1, paddingHorizontal: 14, paddingVertical: 4 }}>
                    <Cut color={C.lilacPale} seed={3} />
                    <View>
                      <TextInput
                        accessibilityLabel={`Message to ${profile.petName}`}
                        placeholder={`Tell ${profile.petName} anything`}
                        placeholderTextColor={C.inkSoft}
                        value={text}
                        onChangeText={setText}
                        onSubmitEditing={() => typed(text)}
                        submitBehavior="submit"
                        multiline
                        onKeyPress={(e) => {
                          // In a browser, Enter in a tall box would add a line instead of sending.
                          const key = e.nativeEvent as { key: string; shiftKey?: boolean };
                          if (Platform.OS !== 'web' || key.key !== 'Enter' || key.shiftKey) return;
                          e.preventDefault();
                          typed(text);
                        }}
                        onContentSizeChange={(e) => setTall(e.nativeEvent.contentSize.height)}
                        returnKeyType="send"
                        maxLength={600}
                        autoFocus={!!opening.write}
                        style={{ fontFamily: F.body, fontSize: 18, lineHeight: 24, color: C.ink, minHeight: 48, maxHeight: 108, paddingVertical: 12, ...(Platform.OS === 'web' ? { height: text ? Math.max(48, tall) : 48 } : null) }}
                      />
                    </View>
                  </View>
                  {text.trim() || !ear.canHear ? (
                    <Btn label="Send" disabled={!text.trim() || thinking} onPress={() => typed(text)} style={{ minHeight: 56, paddingHorizontal: 18 }} />
                  ) : (
                    <Btn label="Talk" color={C.pista} textColor={C.ink} seed={2} onPress={() => { job.current?.abort(); setAsked(''); setOops(''); hush(); ear.start(); }} style={{ minHeight: 56, paddingHorizontal: 18 }} />
                  )}
                </View>
              )}
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const Said = ({ children }: { children: string }) => (
  <View style={{ alignSelf: 'flex-end', maxWidth: '82%', paddingHorizontal: 16, paddingVertical: 11 }}>
    <Cut color={C.ink} seed={1} />
    <Txt color={C.paper}>{children}</Txt>
  </View>
);
const Says = ({ children }: { children: string }) => (
  <View style={{ alignSelf: 'flex-start', maxWidth: '88%', paddingHorizontal: 16, paddingVertical: 11 }}>
    <Cut color={C.blush} seed={2} />
    <Txt style={{ fontSize: 18, lineHeight: 25 }} accessibilityLiveRegion="polite">{children}</Txt>
  </View>
);

function Dots() {
  const [n, setN] = useState(1);
  useEffect(() => {
    const t = setInterval(() => setN((x) => (x % 3) + 1), 380);
    return () => clearInterval(t);
  }, []);
  return (
    <View accessible accessibilityLabel="Thinking" style={{ alignSelf: 'flex-start', flexDirection: 'row', gap: 7, paddingHorizontal: 18, paddingVertical: 17 }}>
      <Cut color={C.blush} seed={2} />
      {[1, 2, 3].map((i) => (
        <View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.ink, opacity: i <= n ? 1 : 0.2 }} />
      ))}
    </View>
  );
}

function Exchange({ t, meals, onSave, onUndo, go }: { t: Turn; meals: Meal[]; onSave: () => void; onUndo: () => void; go: (to: Href) => void }) {
  const mood = MOODS.find((m) => m.key === t.mood);
  const logged = t.mealId ? meals.find((m) => m.id === t.mealId) : undefined;
  const removed = !!t.before && !t.mealId && !t.draft;
  return (
    <Animated.View entering={FadeInDown.duration(220)} style={{ gap: 10 }}>
      <Said>{t.you}</Said>
      <Says>{t.pista}</Says>
      {t.draft && <MealCard d={t.draft} logged={!!logged} gone={!!t.mealId && !logged} onSave={onSave} onUndo={onUndo} onSee={() => go({ pathname: '/meal', params: { id: t.mealId! } })} />}
      {removed && (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Txt color={C.inkSoft}>{t.before!.dish} removed.</Txt>
          <LinkBtn label="Undo" onPress={onUndo} />
        </View>
      )}
      {mood && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MoodEye lid={mood.lid} color={mood.color} size={26} />
          <Txt v="small" color={C.inkSoft}>Today saved as {mood.label.toLowerCase()}</Txt>
        </View>
      )}
      {t.door && (
        <View style={{ alignItems: 'flex-start' }}>
          <Btn label={DOORS[t.door].label} color={C.marigold} textColor={C.ink} seed={1} onPress={() => go(DOORS[t.door!].to)} style={{ minHeight: 50, paddingVertical: 10 }} />
        </View>
      )}
    </Animated.View>
  );
}

function MealCard({ d, logged, gone, onSave, onUndo, onSee }: { d: Draft; logged: boolean; gone: boolean; onSave: () => void; onUndo: () => void; onSee: () => void }) {
  const t = sum(d.items);
  return (
    <View style={{ padding: 16, gap: 10 }}>
      <Cut color={C.pistaPale} seed={0} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <Txt v="title" style={{ fontSize: 19, lineHeight: 26, flex: 1 }}>{d.dish}</Txt>
        <Txt v="title" style={{ fontSize: 19, lineHeight: 26 }}>{t.kcal} cal</Txt>
      </View>
      <View style={{ gap: 4 }}>
        {d.items.map((it, i) => (
          <View key={`${it.name}${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
            <Txt style={{ flex: 1 }}>{it.name}, {it.portion}</Txt>
            <Txt>{it.kcal}</Txt>
          </View>
        ))}
      </View>
      <Txt v="bold">{t.protein} g protein, {t.carbs} g carbs, {t.fat} g fat</Txt>
      {logged ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Txt v="bold">In your {d.slot}</Txt>
          <View style={{ flexDirection: 'row' }}>
            <LinkBtn label="Details" onPress={onSee} />
            <LinkBtn label="Undo" onPress={onUndo} />
          </View>
        </View>
      ) : gone ? (
        <Txt color={C.inkSoft}>Removed from your food.</Txt>
      ) : (
        <Btn label={d.target ? `Update my ${d.slot}` : `Add to ${d.slot}`} seed={1} onPress={onSave} style={{ minHeight: 52, paddingVertical: 10 }} />
      )}
    </View>
  );
}
