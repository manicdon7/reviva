import { SUGGESTED_ACTIVITIES, activityLabel, normaliseActivity, type Activity, type ReactionType } from '@shared/api';
import type { IconName } from '@/components/Icon';

export { SUGGESTED_ACTIVITIES, activityLabel, normaliseActivity };
export type { Activity, ReactionType };

const EXACT: Record<string, IconName> = {
  swimming: 'swimming',
  badminton: 'badminton',
  cycling: 'cycling',
  running: 'running',
  drawing: 'drawing',
  gym: 'gym',
  yoga: 'yoga',
  football: 'football',
  cricket: 'cricket',
  basketball: 'basketball',
  hiking: 'hiking',
  dance: 'dance',
  meditation: 'meditation',
  reading: 'reading',
};

// Custom activities get the closest icon by keyword, or a target if nothing fits.
const KEYWORDS: [RegExp, IconName][] = [
  [/swim|pool|dive|surf/, 'swimming'],
  [/run|jog|marathon|sprint/, 'running'],
  [/cycl|bike|biking/, 'cycling'],
  [/yoga|stretch|pilates/, 'yoga'],
  [/meditat|mindful|breath/, 'meditation'],
  [/danc|zumba|bharatanatyam|kuthu/, 'dance'],
  [/read|book|library/, 'reading'],
  [/cook|bak|chef|kitchen/, 'cooking'],
  [/music|guitar|piano|sing|violin|drum/, 'music'],
  [/writ|journal|poem|blog/, 'writing'],
  [/draw|paint|sketch|art|craft|pottery/, 'drawing'],
  [/hik|trek|climb|walk|trail/, 'hiking'],
  [/foot|soccer/, 'football'],
  [/cricket/, 'cricket'],
  [/basket|volley|throw/, 'basketball'],
  [/tennis|squash|pickle|table/, 'tennis'],
  [/skat|board/, 'skating'],
  [/karate|judo|boxing|martial|taekwondo|kung|wrestl/, 'martial-arts'],
  [/kayak|row|paddle|sail|canoe/, 'paddling'],
  [/gym|lift|weight|crossfit|strength|workout|fitness/, 'gym'],
  [/photo|camera|film|video/, 'camera'],
];

export function activityIcon(activity: string): IconName {
  const exact = EXACT[activity];
  if (exact) return exact;
  return KEYWORDS.find(([pattern]) => pattern.test(activity))?.[1] ?? 'target';
}

export const FEELINGS = ['Personal best', 'Harder than I thought', 'Felt great', 'First time', 'Showed up anyway'];

export const REACTIONS: { type: ReactionType; label: string }[] = [
  { type: 'respect', label: 'Respect' },
  { type: 'inspired', label: 'Inspired' },
  { type: 'count_me_in', label: 'Count me in' },
];

/** Goal ideas for the onboarding and settings screens. Works for any activity. */
export function goalIdeas(activity: string): string[] {
  const known: Record<string, string[]> = {
    swimming: ['Swim 1 km without stopping', 'Learn to swim properly', 'Swim 3 times a week'],
    badminton: ['Play badminton 3 times a week', 'Win a local doubles game', 'Improve my smash'],
    cycling: ['Ride 50 km in one go', 'Cycle to work twice a week', 'Ride ECR to Mahabalipuram'],
    running: ['Run 5 km without stopping', 'Run a 10 km race', 'Run 3 times a week'],
    drawing: ['Fill a sketchbook', 'Draw every day for 30 days', 'Draw people from life'],
    gym: ['Train 4 times a week', 'Do 10 push-ups in a row', 'Deadlift my body weight'],
  };
  const name = activity.toLowerCase();
  return (
    known[activity] ?? [
      `Do ${name} 3 times a week`,
      `Do ${name} every day for 30 days`,
      `Get noticeably better at ${name}`,
    ]
  );
}
