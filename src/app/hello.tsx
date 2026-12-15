import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Page, TornEdge, useScreen } from '../components/Page';
import { Jungle } from '../components/Jungle';
import { Btn, Chip, Field, LinkBtn, Row, Txt } from '../components/ui';
import { useStore } from '../lib/store';
import { macrosFor, shouldNotCut, targetFor } from '../lib/targets';
import type { Activity, Goal, Sex } from '../lib/types';
import { C } from '../theme';

const GOALS: { key: Goal; label: string; reply: string }[] = [
  { key: 'lose', label: 'Lose some weight', reply: 'Gently, then. No starving on my watch.' },
  { key: 'muscle', label: 'Build muscle', reply: 'Strong. I will keep an eye on the protein.' },
  { key: 'steady', label: 'Stay where I am', reply: 'Balance is my whole job. I live on a branch.' },
  { key: 'energy', label: 'Have more energy', reply: 'Good food, steady hours. We can do that.' },
  { key: 'peace', label: 'Feel better about food', reply: 'Best reason there is. No scolding here, ever.' },
];
const SEXES: { key: Sex; label: string }[] = [
  { key: 'female', label: 'Female' },
  { key: 'male', label: 'Male' },
  { key: 'unsaid', label: 'Rather not say' },
];
const DAYS: { key: Activity; label: string }[] = [
  { key: 'desk', label: 'Mostly sitting' },
  { key: 'light', label: 'On my feet a bit' },
  { key: 'active', label: 'Exercise most days' },
  { key: 'athlete', label: 'Train hard daily' },
];
const DIETS = ['Everything', 'Vegetarian', 'Vegan', 'Eggs, no meat', 'Pescatarian', 'Halal', 'Jain', 'Kosher'];
const CUISINES = ['North Indian', 'South Indian', 'Chinese', 'Italian', 'Mexican', 'Japanese', 'Thai', 'Middle Eastern', 'American', 'Korean', 'African', 'Mediterranean'];

const inRange = (s: string, lo: number, hi: number) => {
  const n = Number(s);
  return s.trim() !== '' && Number.isFinite(n) && n >= lo && n <= hi;
};

const STEPS = ['meet', 'name', 'pet', 'why', 'body', 'days', 'food', 'plan'] as const;

export default function Hello() {
  const { saveProfile } = useStore();
  const { width, height } = useScreen();
  const inset = useSafeAreaInsets();
  const [at, setAt] = useState(0);
  const [lick, setLick] = useState(0);
  const [name, setName] = useState('');
  const [petName, setPetName] = useState('Pista');
  const [goal, setGoal] = useState<Goal | null>(null);
  const [why, setWhy] = useState('');
  const [age, setAge] = useState('');
  const [cm, setCm] = useState('');
  const [kg, setKg] = useState('');
  const [sex, setSex] = useState<Sex | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [diet, setDiet] = useState('');
  const [cuisines, setCuisines] = useState<string[]>([]);
  const [avoid, setAvoid] = useState('');
  const [nudge, setNudge] = useState(0);

  const step = STEPS[at];
  const me = name.trim();
  const pet = petName.trim() || 'Pista';
  const body = { age: Number(age), heightCm: Number(cm), weightKg: Number(kg), sex: sex ?? 'unsaid', activity: activity ?? 'light', goal: goal ?? 'steady' } as const;
  const base = step === 'plan' ? targetFor(body) : null;
  const target = base && macrosFor(base.kcal + nudge, body);
  const heldBack = goal === 'lose' && step === 'plan' && shouldNotCut(body);
  const bodyOk = inRange(age, 13, 100) && inRange(cm, 110, 230) && inRange(kg, 30, 300) && !!sex;

  const says: Record<(typeof STEPS)[number], [string, string]> = {
    meet: ['Oh. Hello.', 'I am a chameleon. I turn into whatever you eat, so I have a strong interest in your lunch.'],
    name: ['Who are you?', 'I should know whose shoulder I am sitting on.'],
    pet: [`Nice to meet you, ${me}.`, 'Now name me. I will answer to it forever, so choose well.'],
    why: ['What brings you here?', goal ? GOALS.find((g) => g.key === goal)!.reply : 'Pick the one that feels most true right now.'],
    body: ['A few numbers', 'I use these to work out how much food your day needs. They stay on this phone.'],
    days: ['What is a normal day like?', 'Be honest. I sit on a branch for nine hours.'],
    food: ['What do you like to eat?', 'It helps me recognise your plate. A dosa is not a crepe.'],
    plan: [`Here is our plan, ${me}`, heldBack ? 'Eating less is not a good idea for your body right now, so I set this to keep you steady.' : 'A starting point, not a rule. We can change it whenever.'],
  };
  const ok: Record<(typeof STEPS)[number], boolean> = {
    meet: true,
    name: me.length > 0,
    pet: true,
    why: !!goal,
    body: bodyOk,
    days: !!activity,
    food: !!diet,
    plan: true,
  };
  const cta = step === 'meet' ? 'Nice to meet you' : step === 'plan' ? `Start with ${pet}` : 'Next';

  const next = () => {
    if (!ok[step]) return;
    if (step === 'plan' && target) {
      saveProfile({ ...body, name: me, petName: pet, why: why.trim(), diet, cuisines, avoid: avoid.trim(), target });
      return;
    }
    setLick((n) => n + 1);
    setAt(at + 1);
  };

  const short = at > 0;
  const sceneH = short ? Math.min(210, height * 0.27) : Math.min(380, height * 0.46);

  return (
    <Page color={C.lilac}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          <View style={{ paddingTop: inset.top + 24, paddingHorizontal: 22, gap: 6, minHeight: inset.top + 132 }}>
            <Txt v="title" style={short ? undefined : { fontSize: 40, lineHeight: 48 }} accessibilityRole="header">
              {says[step][0]}
            </Txt>
            <Txt>{says[step][1]}</Txt>
          </View>
          <Jungle width={width} height={sceneH} meals={[]} lick={lick} mood="curious" petScale={0.9} look={short ? 'down' : 'ahead'} />
          <View style={{ marginTop: -8, flexGrow: 1 }}>
            <TornEdge width={width} />
            <View style={{ backgroundColor: C.paper, flexGrow: 1, paddingHorizontal: 22, paddingTop: 14, paddingBottom: inset.bottom + 20, gap: 20, justifyContent: 'space-between' }}>
              <View style={{ gap: 20 }}>
                {step === 'meet' && <Txt>Show me your meals. I will work out the calories, and everything you eat grows into my jungle.</Txt>}
                {step === 'name' && <Field label="Your name" value={name} onChangeText={setName} autoFocus maxLength={24} returnKeyType="next" onSubmitEditing={next} autoComplete="given-name" />}
                {step === 'pet' && <Field label="My name" value={petName} onChangeText={setPetName} maxLength={16} returnKeyType="next" onSubmitEditing={next} placeholder="Pista" />}
                {step === 'why' && (
                  <>
                    <Row>
                      {GOALS.map((g, i) => (
                        <Chip key={g.key} label={g.label} seed={i} on={goal === g.key} onPress={() => setGoal(g.key)} />
                      ))}
                    </Row>
                    <Field label="In your own words, why now? (optional)" value={why} onChangeText={setWhy} maxLength={160} />
                  </>
                )}
                {step === 'body' && (
                  <>
                    <View style={{ flexDirection: 'row', gap: 18 }}>
                      <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={3} />
                      <Field label="Height, cm" value={cm} onChangeText={setCm} keyboardType="number-pad" maxLength={3} />
                      <Field label="Weight, kg" value={kg} onChangeText={setKg} keyboardType="decimal-pad" maxLength={5} />
                    </View>
                    <View style={{ gap: 8 }}>
                      <Txt v="small" color={C.inkSoft}>
                        Sex, used only in the energy formula
                      </Txt>
                      <Row>
                        {SEXES.map((s, i) => (
                          <Chip key={s.key} label={s.label} seed={i} on={sex === s.key} onPress={() => setSex(s.key)} />
                        ))}
                      </Row>
                    </View>
                    {!!age && !!cm && !!kg && !!sex && !bodyOk && (
                      <Txt>Check those numbers: age 13 to 100, height 110 to 230 cm, weight 30 to 300 kg.</Txt>
                    )}
                  </>
                )}
                {step === 'days' && (
                  <Row>
                    {DAYS.map((d, i) => (
                      <Chip key={d.key} label={d.label} seed={i} on={activity === d.key} onPress={() => setActivity(d.key)} />
                    ))}
                  </Row>
                )}
                {step === 'food' && (
                  <>
                    <View style={{ gap: 8 }}>
                      <Txt v="bold">I eat</Txt>
                      <Row>
                        {DIETS.map((d, i) => (
                          <Chip key={d} label={d} seed={i} on={diet === d} onPress={() => setDiet(d)} />
                        ))}
                      </Row>
                    </View>
                    <View style={{ gap: 8 }}>
                      <Txt v="bold">Usually</Txt>
                      <Row>
                        {CUISINES.map((c, i) => (
                          <Chip
                            key={c}
                            label={c}
                            seed={i + 1}
                            onColor={C.marigold}
                            on={cuisines.includes(c)}
                            onPress={() => setCuisines((l) => (l.includes(c) ? l.filter((x) => x !== c) : [...l, c]))}
                          />
                        ))}
                      </Row>
                    </View>
                    <Field label="Allergies or foods you avoid (optional)" value={avoid} onChangeText={setAvoid} maxLength={160} />
                  </>
                )}
                {step === 'plan' && target && base && (
                  <>
                    <View>
                      <Txt v="big">{target.kcal.toLocaleString('en-IN')}</Txt>
                      <Txt v="bold">calories a day</Txt>
                    </View>
                    <Txt>
                      {target.protein} g protein, {target.carbs} g carbs and {target.fat} g fat.
                    </Txt>
                    <Row>
                      {[-100, 0, 100].map((n, i) => (
                        <Chip
                          key={n}
                          label={n === 0 ? 'Feels right' : n < 0 ? 'A bit less' : 'A bit more'}
                          seed={i}
                          on={nudge === n}
                          onPress={() => setNudge(n)}
                        />
                      ))}
                    </Row>
                    <Txt v="small" color={C.inkSoft}>
                      Worked out with the Mifflin-St Jeor formula. It is a general estimate, not medical advice. If you are pregnant or have a health condition, ask your doctor for a number.
                    </Txt>
                  </>
                )}
              </View>
              <View>
                <Btn label={cta} onPress={next} disabled={!ok[step]} seed={at} />
                {at > 0 && <LinkBtn label="Back" onPress={() => setAt(at - 1)} color={C.inkSoft} />}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Page>
  );
}
