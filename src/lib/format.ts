// Display helpers. Copy rules: digits for numbers, sentence case, no exclamation marks.

const IST = 'Asia/Kolkata';

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Just now';
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;
  if (s < 3600) return plural(Math.floor(s / 60), 'minute');
  if (s < 86400) return plural(Math.floor(s / 3600), 'hour');
  const d = Math.floor(s / 86400);
  if (d === 1) return 'Yesterday';
  if (d < 7) return plural(d, 'day');
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

/** Short form for tight spots: "5m", "2h", "3d". */
export function timeShort(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function meetupDay(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const fmt = (x: Date) => x.toLocaleDateString('en-IN', { timeZone: IST });
  const tomorrow = new Date(today.getTime() + 86400000);
  if (fmt(d) === fmt(today)) return 'Today';
  if (fmt(d) === fmt(tomorrow)) return 'Tmrw';
  return d.toLocaleDateString('en-IN', { timeZone: IST, weekday: 'short' });
}

export function meetupTime(iso: string) {
  return new Date(iso)
    .toLocaleTimeString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true })
    .toUpperCase();
}

export function meetupFull(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: IST,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** IST calendar date as YYYY-MM-DD. */
export function todayIST() {
  return new Date().toLocaleDateString('en-CA', { timeZone: IST });
}

export function yesterdayIST() {
  return new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: IST });
}

/** A streak is alive if the last completed day is today or yesterday. */
export function liveStreak(s: { current: number; lastCompletedOn: string | null } | null) {
  if (!s || !s.lastCompletedOn) return { days: 0, ended: false, endedAt: 0 };
  const alive = s.lastCompletedOn === todayIST() || s.lastCompletedOn === yesterdayIST();
  return alive ? { days: s.current, ended: false, endedAt: 0 } : { days: 0, ended: s.current > 0, endedAt: s.current };
}

export function errorText(e: unknown) {
  if (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string') {
    return (e as { message: string }).message;
  }
  return 'Something went wrong. Try again.';
}

/** Quick client-side check for Indian mobile numbers; the server validates properly. */
export function normalisePhone(input: string) {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  return null;
}
