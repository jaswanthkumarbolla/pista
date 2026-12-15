import { requireOptionalNativeModule } from 'expo';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

type Lib = typeof import('expo-speech-recognition');

/** Expo Go does not include the microphone module, and importing it there would crash. So: look first, load second. */
function load(): Lib['ExpoSpeechRecognitionModule'] | null {
  try {
    const there = Platform.OS === 'web' ? 'webkitSpeechRecognition' in globalThis || 'SpeechRecognition' in globalThis : !!requireOptionalNativeModule('ExpoSpeechRecognition');
    if (!there) return null;
    const ear = (require('expo-speech-recognition') as Lib).ExpoSpeechRecognitionModule;
    return Platform.OS === 'web' || ear.isRecognitionAvailable() ? ear : null;
  } catch {
    return null;
  }
}

const OOPS: Record<string, string> = {
  'not-allowed': 'I need your permission to listen. Turn on the microphone in settings, or type to me.',
  'service-not-allowed': 'Listening is turned off on this phone. You can type to me.',
  network: 'I need the internet to hear you. You can type to me.',
  'language-not-supported': 'I cannot hear that language yet. You can type to me.',
};

/** Listen once, show the words as they arrive, then hand over the finished sentence. */
export function useEar(onHeard: (text: string) => void, onOops: (message: string) => void) {
  const ear = useMemo(load, []);
  const [listening, setListening] = useState(false);
  const [words, setWords] = useState('');
  const heard = useRef('');
  const on = useRef(false);
  const call = useRef({ onHeard, onOops });
  useEffect(() => {
    call.current = { onHeard, onOops };
  });

  useEffect(() => {
    if (!ear) return;
    const finish = () => {
      if (!on.current) return;
      on.current = false;
      setListening(false);
      const text = heard.current.trim();
      if (text) call.current.onHeard(text);
    };
    const subs = [
      ear.addListener('result', (e) => {
        if (!on.current) return;
        heard.current = e?.results?.[0]?.transcript ?? heard.current;
        setWords(heard.current);
      }),
      ear.addListener('error', (e) => {
        if (!on.current || e?.error === 'aborted') return;
        const text = heard.current.trim();
        if (!text) {
          on.current = false;
          setListening(false);
          call.current.onOops(OOPS[e?.error ?? ''] ?? 'I did not catch that. Try once more, a little closer.');
        }
      }),
      ear.addListener('end', finish),
    ];
    return () => {
      on.current = false;
      subs.forEach((s) => s.remove());
      ear.abort();
    };
  }, [ear]);

  const start = useCallback(async () => {
    if (!ear || on.current) return;
    try {
      const ok = Platform.OS === 'web' || (await ear.requestPermissionsAsync()).granted;
      if (!ok) return call.current.onOops(OOPS['not-allowed']);
      heard.current = '';
      setWords('');
      on.current = true;
      setListening(true);
      ear.start({ lang: Intl.DateTimeFormat().resolvedOptions().locale || 'en-IN', interimResults: true, continuous: false });
    } catch {
      on.current = false;
      setListening(false);
      call.current.onOops('I could not start listening. You can type to me.');
    }
  }, [ear]);

  const stop = useCallback(() => ear?.stop(), [ear]);
  return { canHear: !!ear, listening, words, start, stop };
}
