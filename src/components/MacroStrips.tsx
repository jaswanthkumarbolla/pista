import { View } from 'react-native';

import type { Macros } from '../lib/types';
import { C, MACROS } from '../theme';
import { PlantArt } from './Jungle';
import { Cut, Txt } from './ui';

/** Macro bars that double as the legend for the jungle: same colour, same plant. */
export function MacroStrips({ eaten, target }: { eaten: Macros; target: Macros }) {
  return (
    <View style={{ gap: 12 }}>
      {MACROS.map(({ key, label, color }, i) => {
        const share = Math.min(1, eaten[key] / Math.max(1, target[key]));
        return (
          <View
            key={key}
            accessible
            accessibilityLabel={`${label}: ${Math.round(eaten[key])} of ${target[key]} grams`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 28, height: 36, alignItems: 'center', justifyContent: 'center' }}>
              <PlantArt kind={key} size={key === 'carbs' ? 28 : 25} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Txt v="bold">{label}</Txt>
                <Txt color={C.inkSoft}>
                  {Math.round(eaten[key])} of {target[key]} g
                </Txt>
              </View>
              <View style={{ height: 13 }}>
                <Cut color={C.lilacPale} seed={i} />
                {share > 0 && (
                  <View style={{ height: 13, width: `${Math.max(3, share * 100)}%` }}>
                    <Cut color={color} seed={i + 1} />
                  </View>
                )}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}
