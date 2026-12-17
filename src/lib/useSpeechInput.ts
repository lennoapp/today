import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useRef, useState } from 'react';
import { localeOf } from './i18n';
import type { Language } from './types';

/**
 * Speech-to-text for a text field. Several screens stay mounted in the drawer,
 * so only the component that started listening reacts to the events.
 */
export function useSpeechInput(lang: Language, onText: (text: string) => void, onError: (msg: string) => void, unavailable: string) {
  const [listening, setListening] = useState(false);
  const active = useRef(false);

  useSpeechRecognitionEvent('start', () => {
    if (active.current) setListening(true);
  });
  useSpeechRecognitionEvent('end', () => {
    if (!active.current) return;
    active.current = false;
    setListening(false);
  });
  useSpeechRecognitionEvent('result', (e) => {
    if (!active.current) return;
    const transcript = e.results[0]?.transcript;
    if (transcript) onText(transcript);
  });
  useSpeechRecognitionEvent('error', (e) => {
    if (!active.current) return;
    active.current = false;
    setListening(false);
    if (e.error !== 'aborted' && e.error !== 'no-speech') onError(e.message || unavailable);
  });

  const toggle = async () => {
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      return;
    }
    try {
      if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return onError(unavailable);
      const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!perm.granted) return onError(unavailable);
      active.current = true;
      ExpoSpeechRecognitionModule.start({ lang: localeOf(lang), interimResults: true, continuous: false });
    } catch {
      active.current = false;
      onError(unavailable);
    }
  };

  return { listening, toggle };
}
