import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Eye } from '../components/Eye';
import { PlantArt } from '../components/Jungle';
import { Page, TornEdge, useScreen } from '../components/Page';
import { Pet } from '../components/Pet';
import { Thali } from '../components/Thali';
import { Btn, Chip, Cut, Field, LinkBtn, Txt } from '../components/ui';
import { AnalyzeError, SAMPLE, analyze, answerSample, applyAnswers, preparePhoto, type Photo } from '../lib/analyze';
import { sum, useStore } from '../lib/store';
import type { Analysis, Answer } from '../lib/types';
import { C, MACROS } from '../theme';

type Phase = 'look' | 'write' | 'think' | 'ask' | 'result' | 'oops';

const THINKING = ['Having a proper look', 'Working out what is on the plate', 'Guessing the size of that spoon', 'Counting the oil you cannot see', 'Adding it all up'];
const PORTIONS = [0, 0.5, 1, 1.5, 2, 3];
const portionLabel: Record<number, string> = { 0: 'None', 0.5: 'Half', 1: 'As seen', 1.5: '1½ times', 2: 'Double', 3: 'Triple' };
const buzz = () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

export default function Scan() {
  const { profile, addMeal } = useStore();
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const [permission, askPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const job = useRef<AbortController | null>(null);

  // Coming from a chat where they already said what they ate.
  const { say } = useLocalSearchParams<{ say?: string }>();
  const [phase, setPhase] = useState<Phase>(say ? 'write' : 'look');
  const [cameraUp, setCameraUp] = useState(false);
  const [shut, setShut] = useState(false);
  const [photo, setPhoto] = useState<Photo>();
  const [text, setText] = useState(say ?? '');
  const [sample, setSample] = useState(false);
  const [result, setResult] = useState<Analysis>();
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [portions, setPortions] = useState<Record<number, number>>({});
  const [oops, setOops] = useState('');
  const [tick, setTick] = useState(0);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (phase !== 'think') return;
    const t = setInterval(() => setTick((n) => n + 1), 2400);
    return () => clearInterval(t);
  }, [phase]);

  if (!profile) return null;

  const show = (a: Analysis) => {
    setResult(a);
    setPortions({});
    if (!a.isFood || a.items.length === 0) {
      setOops(a.petLine || 'I cannot find any food in there.');
      setPhase('oops');
    } else if (a.questions.length) {
      setAnswers({});
      setPhase('ask');
    } else {
      buzz();
      setPhase('result');
    }
  };

  const run = async (input: { photo?: Photo; text?: string; answers?: Answer[]; final?: boolean }) => {
    job.current?.abort();
    const mine = new AbortController();
    job.current = mine;
    setTick(0);
    setPhase('think');
    try {
      const a = await analyze({ ...input, profile, signal: mine.signal });
      if (!mine.signal.aborted) show(a);
    } catch (e) {
      if (mine.signal.aborted) return;
      setOops(e instanceof AnalyzeError ? e.message : 'Something went wrong. Try again.');
      setPhase('oops');
    }
  };

  const usePhoto = async (uri: string, w: number, h: number) => {
    try {
      const p = await preparePhoto(uri, w, h);
      setPhoto(p);
      setSample(false);
      run({ photo: p });
    } catch {
      setOops('That photo could not be opened. Try another one.');
      setPhase('oops');
    }
  };

  const snap = async () => {
    if (!camera.current || shut) return;
    buzz();
    setShut(true);
    try {
      const shot = await camera.current.takePictureAsync({ quality: 0.9 });
      await usePhoto(shot.uri, shot.width, shot.height);
    } catch {
      setOops('The camera did not take that one. Try again.');
      setPhase('oops');
    } finally {
      setShut(false);
    }
  };

  // A browser only gives a live camera on a secure (https or localhost) page. Elsewhere, such as the app opened
  // on a phone by its local address, the phone's own camera app takes the photo instead.
  const live = Platform.OS !== 'web' || (typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia);
  const shoot = async () => {
    buzz();
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }).catch(() => null);
    const a = r && !r.canceled ? r.assets[0] : undefined;
    if (a) usePhoto(a.uri, a.width, a.height);
  };

  const upload = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    const a = r.canceled ? undefined : r.assets[0];
    if (a) usePhoto(a.uri, a.width, a.height);
  };

  const trySample = () => {
    setSample(true);
    setPhoto(undefined);
    setTick(0);
    setPhase('think');
    const mine = new AbortController();
    job.current = mine;
    setTimeout(() => !mine.signal.aborted && show(SAMPLE), 2600);
  };

  const submitAnswers = () => {
    if (!result) return;
    const list = result.questions.map((q, i) => ({ question: q.question, answer: answers[i] ?? 'Not sure' }));
    if (sample) return show(answerSample(list));
    // The first answer already says what each option changes, so the numbers update here at once.
    if (result.questions.every((q) => q.effects?.length === q.options.length)) return show(applyAnswers(result, answers));
    run({ photo, text: text.trim() || undefined, answers: list, final: true });
  };

  const again = () => {
    job.current?.abort();
    setPhoto(undefined);
    setResult(undefined);
    setSample(false);
    setText('');
    setCameraUp(false);
    setPhase('look');
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const scaled = (result?.items ?? []).map((it, i) => {
    const x = portions[i] ?? 1;
    return { ...it, kcal: it.kcal * x, protein: it.protein * x, carbs: it.carbs * x, fat: it.fat * x, fiber: it.fiber * x };
  });
  const total = sum(scaled);
  const asSeen = sum(result?.items ?? []);
  const ratio = asSeen.kcal ? total.kcal / asSeen.kcal : 1;

  const log = () => {
    if (!result) return;
    buzz();
    const r = Math.round;
    addMeal({
      dish: result.dish,
      items: scaled.flatMap((it, i) => {
        const x = portions[i] ?? 1;
        if (!x) return [];
        return [{ name: it.name, portion: x === 1 ? it.portion : `${portionLabel[x]}, from ${it.portion}`, grams: r(it.grams * x), kcal: r(it.kcal), protein: r(it.protein), carbs: r(it.carbs), fat: r(it.fat), fiber: r(it.fiber) }];
      }),
      cuisine: result.cuisine,
      sample: sample || undefined,
      kcal: r(total.kcal),
      protein: r(total.protein),
      carbs: r(total.carbs),
      fat: r(total.fat),
      fiber: r(total.fiber),
    });
    router.dismissTo('/food');
  };

  const eye = Math.min(width * 0.92, height * 0.46);
  const picture = (size: number) =>
    sample ? <Thali size={size} /> : photo ? <Image source={{ uri: photo.uri }} style={{ width: size, height: size }} resizeMode="cover" accessibilityLabel="Your food photo" /> : null;

  const top = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: inset.top + 10, paddingHorizontal: 14 }}>
      <LinkBtn label="Close" onPress={close} />
      {phase !== 'look' && <LinkBtn label="New photo" onPress={again} />}
    </View>
  );

  if (phase === 'look')
    return (
      <Page color={C.pista}>
        {top}
        <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'space-between', paddingBottom: inset.bottom + 18, gap: 12 }}>
          <Txt v="title" style={{ paddingHorizontal: 22, textAlign: 'center' }} accessibilityRole="header">
            What are we eating?
          </Txt>
          <Eye size={eye} closed={live && (shut || (!!permission?.granted && !cameraUp))}>
            {!live ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Take a photo with your camera" onPress={shoot} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 34, gap: 4 }}>
                <Txt v="title" color={C.paper} style={{ textAlign: 'center' }}>
                  Show me
                </Txt>
                <Txt color={C.paper} style={{ textAlign: 'center' }}>
                  Tap to open your camera
                </Txt>
              </Pressable>
            ) : permission?.granted ? (
              <CameraView ref={camera} style={{ flex: 1 }} facing="back" onCameraReady={() => setCameraUp(true)} onMountError={() => setCameraUp(true)} />
            ) : (
              <Pressable accessibilityRole="button" onPress={askPermission} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 34, gap: 4 }}>
                <Txt v="title" color={C.paper} style={{ textAlign: 'center' }}>
                  Open my eye
                </Txt>
                <Txt color={C.paper} style={{ textAlign: 'center' }}>
                  {permission && !permission.canAskAgain ? 'Camera is off. Turn it on in your phone settings.' : 'Tap to allow the camera'}
                </Txt>
              </Pressable>
            )}
          </Eye>
          <View style={{ alignSelf: 'stretch', paddingHorizontal: 22, gap: 10 }}>
            <Btn label="Take the photo" onPress={live ? snap : shoot} disabled={live && (!permission?.granted || !cameraUp)} seed={2} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn label="Choose photo" onPress={upload} color={C.pistaPale} textColor={C.ink} seed={1} style={{ flex: 1, paddingHorizontal: 8 }} />
              <Btn label="Describe it" onPress={() => setPhase('write')} color={C.pistaPale} textColor={C.ink} seed={3} style={{ flex: 1, paddingHorizontal: 8 }} />
            </View>
            <LinkBtn label="No food nearby? Try a sample plate" onPress={trySample} />
            <Txt v="small" style={{ textAlign: 'center' }}>
              Photos go to Google, and people there may see them. Show only the food.
            </Txt>
          </View>
        </ScrollView>
      </Page>
    );

  if (phase === 'think')
    return (
      <Page color={C.pista}>
        {top}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: inset.bottom + 20 }}>
          <Eye size={Math.min(eye, 300)} closed={false}>
            {picture(Math.min(eye, 300) * 0.8) ?? (
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }}>
                <Txt v="bold" color={C.paper} style={{ textAlign: 'center' }} numberOfLines={6}>
                  {text}
                </Txt>
              </View>
            )}
          </Eye>
          <Txt v="title" style={{ textAlign: 'center', paddingHorizontal: 30, minHeight: 68 }} accessibilityLiveRegion="polite">
            {THINKING[Math.min(tick, THINKING.length - 1)]}
          </Txt>
          {/* On the same green as the page, so the pet sits on a lilac scrap. */}
          <View style={{ width: 250, height: 180, alignItems: 'center', justifyContent: 'center' }}>
            <Cut color={C.lilac} seed={2} />
            <Pet width={200} mood="curious" look="up" lick={tick} />
          </View>
        </View>
      </Page>
    );

  if (phase === 'write')
    return (
      <Page color={C.pista}>
        {top}
        <KeyboardAvoidingView style={{ flex: 1, padding: 22, gap: 22 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Txt v="title" accessibilityRole="header">
            Tell me about it
          </Txt>
          <Field label="What and roughly how much" value={text} onChangeText={setText} autoFocus maxLength={500} multiline placeholder="2 idlis, sambar, coconut chutney" style={{ flexGrow: 0, flexBasis: 'auto' }} />
          <Btn label="Work it out" disabled={text.trim().length < 3} onPress={() => run({ text: text.trim() })} />
        </KeyboardAvoidingView>
      </Page>
    );

  if (phase === 'oops')
    return (
      <Page color={C.lilac}>
        {top}
        <View style={{ flex: 1, justifyContent: 'center', padding: 22, gap: 18 }}>
          <View style={{ alignItems: 'center' }}>
            <Pet width={240} mood="curious" look="down" />
          </View>
          <Txt v="title" accessibilityRole="header">
            That did not work
          </Txt>
          <Txt>{oops}</Txt>
          {(photo || text.trim()) && !result && <Btn label="Try again" onPress={() => run({ photo, text: text.trim() || undefined })} />}
          <Btn label="New photo" color={C.pista} textColor={C.ink} seed={1} onPress={again} />
          <LinkBtn label="Describe it instead" onPress={() => { setPhoto(undefined); setResult(undefined); setPhase('write'); }} />
        </View>
      </Page>
    );

  if (!result) return null;

  const asking = phase === 'ask';
  return (
    <Page color={C.pista}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        {top}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingVertical: 10 }}>
          {(photo || sample) && (
            <Eye size={138} closed={false}>
              {picture(111)}
            </Eye>
          )}
          <View style={{ flex: 1, gap: 4 }}>
            <Txt v="title" style={{ fontSize: 23, lineHeight: 29 }} accessibilityRole="header">
              {asking ? `${result.questions.length === 1 ? 'One thing' : 'Quick questions'} first` : result.dish}
            </Txt>
            <Txt>{asking ? `I think this is ${result.dish}.` : result.cuisine}</Txt>
          </View>
        </View>

        <TornEdge width={width} />
        <View style={{ backgroundColor: C.paper, flexGrow: 1, paddingHorizontal: 22, paddingTop: 12, paddingBottom: inset.bottom + 24, gap: 26 }}>
          {asking ? (
            <>
              {result.questions.map((q, i) => (
                <View key={q.question} style={{ gap: 10 }}>
                  <View>
                    <Txt v="bold" style={{ fontSize: 20, lineHeight: 26 }}>
                      {q.question}
                    </Txt>
                    <Txt v="small" color={C.inkSoft}>
                      {q.why}
                    </Txt>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {[...q.options, 'Not sure'].map((o, j) => (
                      <Chip key={o} label={o} seed={i + j} on={answers[i] === o} onPress={() => setAnswers((a) => ({ ...a, [i]: o }))} />
                    ))}
                  </View>
                </View>
              ))}
              <View>
                <Btn label="Work it out" onPress={submitAnswers} disabled={Object.keys(answers).length === 0} />
                <LinkBtn label="Skip, use your best guess" onPress={() => setPhase('result')} />
              </View>
            </>
          ) : (
            <>
              <View style={{ gap: 2 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
                  <Txt v="big">{Math.round(total.kcal).toLocaleString('en-IN')}</Txt>
                  <Txt v="bold" style={{ paddingBottom: 12 }}>
                    calories
                  </Txt>
                </View>
                <Txt color={C.inkSoft}>
                  Likely between {Math.round(result.kcalLow * ratio)} and {Math.round(result.kcalHigh * ratio)}.
                  {result.confidence === 'low' ? ' This one is a rough guess.' : ''}
                </Txt>
                {sample && <Txt color={C.inkSoft}>Sample plate with fixed numbers, not read by AI.</Txt>}
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                {MACROS.map(({ key, label, color }, i) => (
                  <View key={key} style={{ flex: 1, padding: 12, gap: 2, minHeight: 82, justifyContent: 'center' }}>
                    <Cut color={color} seed={i} />
                    <Txt v="title" color={key === 'protein' ? C.paper : C.ink} style={{ fontSize: 23, lineHeight: 29 }}>
                      {Math.round(total[key])} g
                    </Txt>
                    <Txt v="bold" color={key === 'protein' ? C.paper : C.ink}>
                      {label}
                    </Txt>
                  </View>
                ))}
              </View>

              <View style={{ gap: 4 }}>
                <Txt v="title" style={{ fontSize: 20, lineHeight: 27 }} accessibilityRole="header">
                  What I can see
                </Txt>
                <Txt color={C.inkSoft}>Had more or less? Change the amount.</Txt>
                {result.items.map((it, i) => {
                  const x = portions[i] ?? 1;
                  const at = PORTIONS.indexOf(x);
                  const step = (d: number) => setPortions((p) => ({ ...p, [i]: PORTIONS[at + d] }));
                  return (
                    <View key={`${it.name}${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, opacity: x === 0 ? 0.45 : 1 }}>
                      <View style={{ flex: 1 }}>
                        <Txt v="bold">{it.name}</Txt>
                        <Txt v="small" color={C.inkSoft}>
                          {x === 1 ? `${it.portion}, ` : ''}
                          {Math.round(it.grams * x)} g, {Math.round(it.kcal * x)} cal
                        </Txt>
                        <Txt v="small" color={C.inkSoft}>
                          {Math.round(it.protein * x)} g protein, {Math.round(it.carbs * x)} g carbs, {Math.round(it.fat * x)} g fat
                        </Txt>
                      </View>
                      <Stepper label={`Less ${it.name}`} sign="−" off={at === 0} onPress={() => step(-1)} />
                      <Txt v="small" style={{ width: 58, textAlign: 'center' }}>
                        {portionLabel[x]}
                      </Txt>
                      <Stepper label={`More ${it.name}`} sign="+" off={at === PORTIONS.length - 1} onPress={() => step(1)} />
                    </View>
                  );
                })}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Pet width={130} lick={1} patches={[C.cobalt, C.marigold, C.guava]} />
                <Txt v="bold" style={{ flex: 1 }}>
                  {result.petLine}
                </Txt>
              </View>

              <View style={{ gap: 12 }}>
                <Btn label="Add to my jungle" onPress={log} disabled={total.kcal <= 0} />
                <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
                  {MACROS.filter(({ key }) => total[key] >= 3).map(({ key }) => (
                    <PlantArt key={key} kind={key} size={24} />
                  ))}
                  <Txt v="small" color={C.inkSoft}>
                    will grow
                  </Txt>
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </Page>
  );
}

function Stepper({ sign, label, off, onPress }: { sign: string; label: string; off: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={off}
      onPress={onPress}
      hitSlop={4}
      style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}>
      <Cut color={C.lilacPale} seed={sign === '+' ? 1 : 2} />
      <Txt v="bold" style={{ fontSize: 22 }}>
        {sign}
      </Txt>
    </Pressable>
  );
}
