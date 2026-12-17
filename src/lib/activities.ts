import {
  SUGGESTED_ACTIVITIES,
  activityLabel,
  catalogEntry,
  normaliseActivity,
  type Activity,
  type ActivityCategory,
  type ReactionType,
} from '@shared/api';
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
  [/bak|cake/, 'cake'],
  [/cook|chef|kitchen|food/, 'cooking'],
  [/piano|keyboard/, 'piano'],
  [/music|guitar|sing|violin|drum|flute/, 'music'],
  [/journal|diary/, 'journal'],
  [/writ|poem|blog|story/, 'writing'],
  [/photo|camera|film|video/, 'camera'],
  [/draw|sketch|art|craft/, 'drawing'],
  [/paint|brush/, 'brush'],
  [/pottery|knit|crochet|sew|embroider|weav/, 'craft'],
  [/chess|board game|carrom|sudoku|puzzle/, 'chess'],
  [/cod(e|ing)|program|develop|hack/, 'code'],
  [/language|english|hindi|tamil|spanish|french|german/, 'language'],
  [/speak|debate|toastmaster|podcast/, 'speaking'],
  [/volunteer|charity|clean.?up|donat|community/, 'volunteer'],
  [/garden|plant|farm|compost/, 'plant'],
  [/bird/, 'bird'],
  [/hik|trek|climb|trail/, 'hiking'],
  [/walk/, 'walking'],
  [/foot|soccer/, 'football'],
  [/cricket/, 'cricket'],
  [/volley/, 'volleyball'],
  [/basket|netball|throw/, 'basketball'],
  [/table.?tennis|ping/, 'table-tennis'],
  [/tennis|squash|pickle/, 'tennis'],
  [/skat|board/, 'skating'],
  [/box/, 'boxing'],
  [/karate|judo|martial|taekwondo|kung|wrestl/, 'martial-arts'],
  [/kayak|row|paddle|sail|canoe/, 'paddling'],
  [/gym|lift|weight|crossfit|strength|workout|fitness/, 'gym'],
];

const FALLBACK: Record<ActivityCategory, IconName> = {
  fitness: 'zap',
  outdoor: 'compass',
  culture: 'sparkles',
  chill: 'meditation',
  food: 'cooking',
};

export function activityIcon(activity: string): IconName {
  const exact = EXACT[activity];
  if (exact) return exact;
  const byWord = KEYWORDS.find(([pattern]) => pattern.test(activity))?.[1];
  if (byWord) return byWord;
  return FALLBACK[catalogEntry(activity)?.category ?? 'fitness'];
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
