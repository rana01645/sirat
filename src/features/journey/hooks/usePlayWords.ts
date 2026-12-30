// Plays the recitation of one or more words, one after another.

import { useCallback, useEffect, useRef } from 'react';
import { Audio } from 'expo-av';
import { getWordAudioUrl } from '@/src/features/vocabulary/hooks/useWordAudio';

export function usePlayWords() {
  const soundRef = useRef<Audio.Sound | null>(null);
  const runRef = useRef(0); // a newer run stops an older one

  const stop = useCallback(() => {
    runRef.current++;
    soundRef.current?.unloadAsync().catch(() => {});
    soundRef.current = null;
  }, []);

  useEffect(() => stop, [stop]);

  return useCallback(async (refs: readonly string[]) => {
    stop();
    const run = runRef.current;
    try {
      for (const ref of refs) {
        const [surah, verse, position] = ref.split(':').map(Number);
        const { sound } = await Audio.Sound.createAsync({ uri: getWordAudioUrl(surah, verse, position) });
        if (run !== runRef.current) {
          await sound.unloadAsync();
          return;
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
        if (run !== runRef.current) return;
      }
    } catch {
      // Offline, or the browser blocked it: the lesson works without sound
    }
  }, [stop]);
}
