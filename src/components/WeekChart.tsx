import { Pressable, View } from 'react-native';

import { weekday, type Day } from '../lib/week';
import { C, CHART, MACROS } from '../theme';
import { MOODS, MoodEye } from './MoodEye';
import { Txt } from './ui';

const KCAL_PER_G = { protein: 4, carbs: 4, fat: 9 } as const;
const PLOT = 150;

/** Calories per day, split by where they came from. Tap a day to read it. */
export function WeekChart({ days, target, picked, onPick }: { days: Day[]; target: number; picked: string; onPick: (key: string) => void }) {
  const max = Math.max(target * 1.15, ...days.map((d) => d.total.kcal * 1.05));
  const line = PLOT - (target / max) * PLOT;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 }}>
        {MACROS.map((m) => (
          <View key={m.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 13, height: 13, backgroundColor: CHART[m.key] }} />
            <Txt v="small">{m.label}</Txt>
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 16, height: 2, backgroundColor: C.ink }} />
          <Txt v="small">Your plan, {target.toLocaleString('en-IN')}</Txt>
        </View>
      </View>
      <View>
        <View style={{ flexDirection: 'row' }}>
          {days.map((d) => {
            const on = d.key === picked;
            const parts = MACROS.map((m) => ({ ...m, cal: d.total[m.key] * KCAL_PER_G[m.key] }));
            const all = parts.reduce((n, p) => n + p.cal, 0) || 1;
            const mood = MOODS.find((m) => m.key === d.mood);
            return (
              <Pressable
                key={d.key}
                accessibilityRole="button"
                disabled={d.future}
                accessibilityState={{ selected: on, disabled: d.future }}
                accessibilityLabel={`${weekday(d)}, ${d.meals.length ? `${d.total.kcal} calories` : 'nothing logged'}${mood ? `, felt ${mood.label.toLowerCase()}` : ''}`}
                onPress={() => onPick(d.key)}
                style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                <View style={{ height: PLOT, width: 26, justifyContent: 'flex-end' }}>
                  {d.meals.length > 0 ? (
                    <View style={{ height: (d.total.kcal / max) * PLOT, gap: 2, borderTopLeftRadius: 4, borderTopRightRadius: 4, overflow: 'hidden' }}>
                      {/* protein sits on the baseline, so it can be compared across days */}
                      {[...parts].reverse().map((p) => p.cal > 0 && <View key={p.key} style={{ flexGrow: p.cal / all, flexBasis: 0, backgroundColor: CHART[p.key] }} />)}
                    </View>
                  ) : (
                    !d.future && <View style={{ height: 4, backgroundColor: C.lilac }} />
                  )}
                </View>
                <View style={{ alignItems: 'center', paddingHorizontal: 5, backgroundColor: on ? C.ink : 'transparent' }}>
                  <Txt v="small" color={on ? C.paper : d.future ? '#8D7FA3' : C.ink}>
                    {weekday(d, 'short')}
                  </Txt>
                </View>
                <View style={{ height: 30, justifyContent: 'center' }}>{mood && <MoodEye lid={mood.lid} color={mood.color} size={28} />}</View>
              </Pressable>
            );
          })}
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: line, height: 2, backgroundColor: C.ink, pointerEvents: 'none' }} />
      </View>
    </View>
  );
}
