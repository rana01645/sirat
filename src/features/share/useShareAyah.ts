// State for a "share this ayah" button.

import { useCallback, useRef, useState } from 'react';
import type { Ayah } from '@/src/types/quran';
import { shareAyah } from './share';

const DONE_MS = 2500;

export function useShareAyah() {
  const [label, setLabel] = useState('শেয়ার');
  const busy = useRef(false);

  const share = useCallback(async (ayah: Ayah) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await shareAyah(ayah);
      if (result === 'saved') setLabel('ছবি নামানো হয়েছে');
    } catch (err) {
      console.error('[Share] error:', err);
      setLabel('শেয়ার করা যায়নি');
    } finally {
      busy.current = false;
      setTimeout(() => setLabel('শেয়ার'), DONE_MS);
    }
  }, []);

  return { label, share };
}
