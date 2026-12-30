// Plays the recitation of words, one after another, or of a whole ayah.
// What isn't in the Quran is read by the device's own voice.

import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Audio } from 'expo-av';
import { getAyahAudioUrl } from '@/src/features/reader/hooks/useAudioPlayer';
import { getWordAudioUrl } from '@/src/features/vocabulary/hooks/useWordAudio';
import { speakArabic, stopSpeaking } from '../lib/device-voice';
import { AYAHS, WORDS, isQuran } from '../lib/journey';

export interface Recitation {
  /** Both resolve to false if there was nothing to hear: offline, or blocked by the browser. */
  playWords: (refs: readonly string[]) => Promise<boolean>;
  playAyah: (ayah: string) => Promise<boolean>;
  stop: () => void;
}

export function useRecitation(): Recitation {
  const soundRef = useRef<Audio.Sound | null>(null);
  const runRef = useRef(0); // a newer run stops an older one

  const stop = useCallback(() => {
    runRef.current++;
    stopSpeaking();
    soundRef.current?.unloadAsync().catch(() => {});
    soundRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  const play = useCallback(async (urls: readonly string[]): Promise<boolean> => {
    stop();
    const run = runRef.current;
    try {
      for (const uri of urls) {
        const { sound } = await Audio.Sound.createAsync({ uri });
        if (run !== runRef.current) {
          await sound.unloadAsync();
          return true;
        }
        soundRef.current = sound;
        const finished = new Promise<void>((resolve) => {
          sound.setOnPlaybackStatusUpdate((status) => {
            if (!status.isLoaded || status.didJustFinish) resolve();
          });
        });
        await sound.playAsync();
        await finished;
        await sound.unloadAsync();
        if (run !== runRef.current) return true;
      }
      return true;
    } catch {
      return run !== runRef.current;
    }
  }, [stop]);

  const speak = useCallback(async (text: string): Promise<boolean> => {
    stop();
    try {
      await speakArabic(text);
      return true;
    } catch {
      return false;
    }
  }, [stop]);

  return useMemo(() => ({
    stop,
    playWords: (refs) => {
      if (refs.length === 1 && WORDS[refs[0]].refs.length === 0) return speak(WORDS[refs[0]].ar);
      return play(refs.flatMap((ref) => WORDS[ref].refs).map((place) => {
        const [surah, verse, position] = place.split(':').map(Number);
        return getWordAudioUrl(surah, verse, position);
      }));
    },
    playAyah: (ayah) => {
      if (!isQuran(ayah)) return speak(AYAHS[ayah].words.map((ref) => WORDS[ref].ar).join(' '));
      const [surah, verse] = ayah.split(':').map(Number);
      return play([getAyahAudioUrl(surah, verse)]);
    },
  }), [play, speak, stop]);
}
