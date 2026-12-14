import type { Activity, ReactionType } from '@shared/api';
import type { IconName } from '@/components/Icon';

export { ACTIVITIES } from '@shared/api';
export type { Activity, ReactionType };

export const ACTIVITY_LABEL: Record<Activity, string> = {
  swimming: 'Swimming',
  badminton: 'Badminton',
  cycling: 'Cycling',
  running: 'Running',
  drawing: 'Drawing',
  gym: 'Gym',
};

/** Each activity has an icon of the same name. */
export const ACTIVITY_ICON: Record<Activity, IconName> = {
  swimming: 'swimming',
  badminton: 'badminton',
  cycling: 'cycling',
  running: 'running',
  drawing: 'drawing',
  gym: 'gym',
};

export const FEELINGS = ['Personal best', 'Harder than I thought', 'Felt great', 'First time', 'Showed up anyway'];

export const REACTIONS: { type: ReactionType; label: string }[] = [
  { type: 'respect', label: 'Respect' },
  { type: 'inspired', label: 'Inspired' },
  { type: 'count_me_in', label: 'Count me in' },
];
