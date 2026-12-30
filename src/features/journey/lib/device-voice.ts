// The device's own Arabic voice, for words of the prayer that no Quran reciter has recorded.
// Not every device has one. Web only.

import { useSyncExternalStore } from 'react';

const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
const RATE = 0.7;

const arabicVoice = () => {
  const voices = synth?.getVoices().filter((v) => /^ar\b/i.test(v.lang)) ?? [];
  return voices.find((v) => v.localService) ?? voices[0];
};

const subscribe = (onChange: () => void) => {
  synth?.addEventListener?.('voiceschanged', onChange); // browsers load the list late
  return () => synth?.removeEventListener?.('voiceschanged', onChange);
};

export const useHasDeviceVoice = () => useSyncExternalStore(subscribe, () => !!arabicVoice(), () => false);

export const stopSpeaking = () => synth?.cancel();

/** Resolves when it is finished or stopped. */
export function speakArabic(text: string): Promise<void> {
  const voice = arabicVoice();
  if (!synth || !voice) return Promise.reject(new Error('No Arabic voice'));
  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = RATE;
    utterance.onend = () => resolve();
    utterance.onerror = (event) =>
      event.error === 'canceled' || event.error === 'interrupted' ? resolve() : reject(new Error(event.error));
    synth.speak(utterance);
  });
}
