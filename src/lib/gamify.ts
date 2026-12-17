import { catalogEntry } from '@shared/api';
import type { Category, Rarity } from '@/theme';

// Categories, rarity and levels from the Reviva brand book. All pure, so screens can derive them
// from data the API already sends.

const CATEGORY_RULES: [RegExp, Category][] = [
  [/cook|bak|food|cuisine|chef|kitchen|eat/, 'food'],
  [
    /hik|trek|climb|trail|walk|cycl|bike|kayak|paddl|row|sail|canoe|garden|plant|bird|camp|beach|sunrise|outdoor/,
    'outdoor',
  ],
  [
    /draw|paint|sketch|art|craft|music|guitar|piano|sing|danc|read|book|writ|poem|photo|pottery|knit|crochet|sew|language|speak|museum|theat|gig|cod(e|ing)|program/,
    'culture',
  ],
  [/meditat|mindful|journal|chess|board|puzzle|movie|picnic|volunteer|breath/, 'chill'],
];

/** Which of the five quest categories an activity belongs to. Sport and fitness is the default. */
export function categoryOf(activity: string): Category {
  const a = activity.toLowerCase();
  const listed = catalogEntry(a)?.category;
  if (listed) return listed;
  return CATEGORY_RULES.find(([re]) => re.test(a))?.[1] ?? 'fitness';
}

/** Rarity from XP, using the brand book's starting ranges (tune once real people play). */
export function rarityOf(xp: number): Rarity {
  if (xp >= 250) return 'legendary';
  if (xp >= 100) return 'epic';
  if (xp >= 40) return 'rare';
  return 'common';
}

const TITLES = ['Rookie', 'Explorer', 'Adventurer', 'Trailblazer', 'Pathfinder', 'Quest Hero', 'Legend'];

/**
 * Levels get a little further apart each time: level 2 at 100 XP, 3 at 250, 4 at 450, and so on
 * (each step 50 XP longer than the one before).
 */
export function levelFor(xp: number) {
  let level = 1;
  let floor = 0;
  let step = 100;
  while (xp >= floor + step) {
    floor += step;
    level += 1;
    step += 50;
  }
  return {
    level,
    title: TITLES[Math.min(level - 1, TITLES.length - 1)]!,
    /** XP earned inside this level. */
    into: xp - floor,
    /** XP this level needs in all. */
    span: step,
    toNext: floor + step - xp,
    progress: (xp - floor) / step,
  };
}

export type Level = ReturnType<typeof levelFor>;
