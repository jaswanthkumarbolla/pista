import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Page } from '../components/Page';
import { LinkBtn, Row, Txt } from '../components/ui';
import { useStore } from '../lib/store';
import type { Goal } from '../lib/types';
import { C } from '../theme';

const GOAL: Record<Goal, string> = { lose: 'Lose some weight', muscle: 'Build muscle', steady: 'Stay where I am', energy: 'Have more energy', peace: 'Feel better about food' };

export default function Plan() {
  const { profile, talks, forgetTalks, startOver } = useStore();
  const inset = useSafeAreaInsets();
  const [sure, setSure] = useState(false);
  if (!profile) return null;
  const t = profile.target;
  const rows = [
    ['Why I am here', [GOAL[profile.goal], profile.why].filter(Boolean).join('. ')],
    ['A day of food', `${t.kcal.toLocaleString('en-IN')} calories, with ${t.protein} g protein, ${t.carbs} g carbs and ${t.fat} g fat`],
    ['How I eat', [profile.diet, ...profile.cuisines].join(', ')],
    ...(profile.avoid ? [['What I avoid', profile.avoid]] : []),
  ];
  return (
    <Page color={C.paper}>
      <ScrollView contentContainerStyle={{ paddingTop: inset.top + 10, paddingHorizontal: 22, paddingBottom: inset.bottom + 30, gap: 24 }}>
        <View style={{ alignItems: 'flex-start', marginLeft: -8 }}>
          <LinkBtn label="Close" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
        <Txt v="title" accessibilityRole="header">{profile.name} and {profile.petName}</Txt>
        {rows.map(([k, v]) => (
          <View key={k} style={{ gap: 2 }}>
            <Txt color={C.inkSoft}>{k}</Txt>
            <Txt v="bold" style={{ fontSize: 19, lineHeight: 26 }}>{v}</Txt>
          </View>
        ))}
        <View style={{ alignItems: 'flex-start', marginLeft: -8 }}>
          {talks.length > 0 && <LinkBtn label={`Make ${profile.petName} forget our talks`} color={C.inkSoft} onPress={forgetTalks} />}
          {sure ? (
            <Row gap={16}>
              <LinkBtn label="Erase everything" onPress={startOver} />
              <LinkBtn label="Keep it" onPress={() => setSure(false)} />
            </Row>
          ) : (
            <LinkBtn label="Start over" color={C.inkSoft} onPress={() => setSure(true)} />
          )}
        </View>
      </ScrollView>
    </Page>
  );
}
