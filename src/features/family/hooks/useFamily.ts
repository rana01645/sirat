// This person's family: reports the days they learned, and loads how everybody is doing.

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useDatabaseContext } from '@/src/shared/providers/DatabaseProvider';
import { useGamificationStore } from '@/src/shared/stores/gamificationStore';
import { localDateInDays, localDateStr } from '@/src/shared/lib/date';
import * as api from '../lib/api';

interface Membership {
  token: string;
  sent_day: string | null; // the last day already reported
}

export interface FamilyView extends api.Family {
  learnedToday: string[]; // names
}

/** A streak is alive if somebody learned today, or yesterday and today isn't over. */
function toView(family: api.Family): FamilyView {
  const alive = family.lastDay !== null && family.lastDay >= localDateInDays(-1);
  const today = localDateStr();
  return {
    ...family,
    streak: alive ? family.streak : 0,
    learnedToday: family.members.filter((m) => m.lastDay !== null && m.lastDay >= today).map((m) => m.name),
  };
}

export function useFamily() {
  const { db } = useDatabaseContext();
  const lastSessionDate = useGamificationStore((s) => s.lastSessionDate);
  const [family, setFamily] = useState<FamilyView | null>(null);
  const [status, setStatus] = useState<'loading' | 'none' | 'joined' | 'offline'>('loading');

  const refresh = useCallback(async () => {
    const membership = await db.getFirstAsync<Membership>('SELECT token, sent_day FROM family_membership WHERE id = 1');
    if (!membership) {
      setFamily(null);
      setStatus('none');
      return;
    }
    try {
      const { token, sent_day } = membership;
      const isNews = lastSessionDate !== null && lastSessionDate !== sent_day && lastSessionDate >= localDateInDays(-1);
      const state = isNews ? await api.sendDay(token, lastSessionDate) : await api.getFamily(token);
      if (isNews) await db.runAsync('UPDATE family_membership SET sent_day = ? WHERE id = 1', lastSessionDate);
      setFamily(toView(state));
      setStatus('joined');
    } catch (err) {
      if (err instanceof api.FamilyError && err.message === 'not_a_member') {
        await db.runAsync('DELETE FROM family_membership');
        setFamily(null);
        setStatus('none');
      } else setStatus('offline');
    }
  }, [db, lastSessionDate]);

  useFocusEffect(
    useCallback(() => {
      if (!api.FAMILY_ENABLED) return;
      refresh().catch((err) => console.error('[Family] load error:', err));
    }, [refresh])
  );

  /** Start a family, or join the one with this code. */
  const enter = useCallback(async (name: string, code?: string) => {
    const { token } = code === undefined ? await api.startFamily(name) : await api.joinFamily(name, code);
    await db.runAsync('INSERT OR REPLACE INTO family_membership (id, token) VALUES (1, ?)', token);
    await refresh();
  }, [db, refresh]);

  const leave = useCallback(async () => {
    const membership = await db.getFirstAsync<Membership>('SELECT token FROM family_membership WHERE id = 1');
    if (membership) await api.leaveFamily(membership.token);
    await db.runAsync('DELETE FROM family_membership');
    await refresh();
  }, [db, refresh]);

  return { family, status, enter, leave, refresh };
}
