// src/shared/lib/date.ts

/** The local date this many days from now, as YYYY-MM-DD. */
export function localDateInDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localDateStr(date);
}

/** Today (or the given moment) as YYYY-MM-DD in the user's own timezone. */
export function localDateStr(date: Date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}
