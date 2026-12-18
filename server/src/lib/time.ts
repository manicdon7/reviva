// People in the beta live in India, so "today" and "this week" are India dates (UTC+5:30, no DST).
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

function istParts(now: Date) {
  return new Date(now.getTime() + IST_OFFSET_MS);
}

/** India calendar date as YYYY-MM-DD. */
export function istDate(now: Date): string {
  return istParts(now).toISOString().slice(0, 10);
}

export function istYesterday(now: Date): string {
  return istDate(new Date(now.getTime() - DAY_MS));
}

/** Monday of the current India week, as YYYY-MM-DD. */
export function istWeekStart(now: Date): string {
  const d = istParts(now);
  const sinceMonday = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - sinceMonday * DAY_MS).toISOString().slice(0, 10);
}

/** Hour of the day in India (0 to 23). */
export function istHour(now: Date): number {
  return istParts(now).getUTCHours();
}
