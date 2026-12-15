import { DelaGothicOne_400Regular } from '@expo-google-fonts/dela-gothic-one';
import { Gabarito_500Medium, Gabarito_700Bold } from '@expo-google-fonts/gabarito';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ChatProvider } from '../components/Chat';
import { GazeRoot } from '../components/Gaze';
import { StoreProvider, useStore } from '../lib/store';
import { C } from '../theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Screens() {
  const { ready, profile } = useStore();
  const [fonts, fontError] = useFonts({ DelaGothicOne_400Regular, Gabarito_500Medium, Gabarito_700Bold });
  const go = ready && (fonts || !!fontError);
  useEffect(() => {
    if (go) SplashScreen.hideAsync().catch(() => {});
  }, [go]);
  if (!go) return null;
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.lilac } }}>
      <Stack.Protected guard={!!profile}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="breathe" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="meal" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="plan" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="scan" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="me" options={{ animation: 'slide_from_right' }} />
      </Stack.Protected>
      <Stack.Protected guard={!profile}>
        <Stack.Screen name="hello" />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
        <GazeRoot>
          <ChatProvider>
            <Screens />
          </ChatProvider>
        </GazeRoot>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
