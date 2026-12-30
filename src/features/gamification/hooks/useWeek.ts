// The last seven days, and on which of them the daily goal was reached.

import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useDatabaseContext } from '@/src/shared/providers/DatabaseProvider';
import { useGamificationStore } from '@/src/shared/stores/gamificationStore';
import { localDateInDays } from '@/src/shared/lib/date';

const DAY_LETTERS = ['র', 'সো', 'ম', 'বু', 'বৃ', 'শু', 'শ']; // Sunday first

export interface WeekDay {
  date: string;
  letter: string;
  done: boolean;
  isToday: boolean;
}

export function useWeek(): WeekDay[] {
  const { db } = useDatabaseContext();
  const doneToday = useGamificationStore((s) => s.dailyProgress.goalCompleted);
  const [doneDates, setDoneDates] = useState<ReadonlySet<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      db.getAllAsync<{ date: string }>(
        'SELECT date FROM daily_logs WHERE goal_completed = 1 AND date >= ?',
        localDateInDays(-6)
      )
        .then((rows) => setDoneDates(new Set(rows.map((r) => r.date))))
        .catch((err) => console.error('[Week] load error:', err));
    }, [db])
  );

  return Array.from({ length: 7 }, (_, i) => {
    const date = localDateInDays(i - 6);
    const isToday = i === 6;
    const [y, m, d] = date.split('-').map(Number);
    return {
      date,
      letter: DAY_LETTERS[new Date(y, m - 1, d).getDay()],
      done: isToday ? doneToday : doneDates.has(date),
      isToday,
    };
  });
}
