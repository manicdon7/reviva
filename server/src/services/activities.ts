import { SUGGESTED_ACTIVITIES, closestActivity } from '../../../shared/api.js';
import type { Collections } from '../db.js';

// Activities people follow can be anything, so spelling mistakes would split a community in two
// ("swiming" and "swimming"). Names are checked against everything already in use; a name that is
// one letter away from a known activity of five or more letters is treated as that activity.
const TTL_MS = 60_000;
const cache = new WeakMap<Collections, { at: number; names: Set<string> }>();

async function known(db: Collections): Promise<Set<string>> {
  const hit = cache.get(db);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.names;
  const [followed, hosted] = await Promise.all([
    db.users.distinct('interests.activity') as Promise<string[]>,
    db.meetups.distinct('activity') as Promise<string[]>,
  ]);
  const names = new Set<string>([...SUGGESTED_ACTIVITIES, ...followed, ...hosted]);
  cache.set(db, { at: Date.now(), names });
  return names;
}

/**
 * The activity to store for a (normalised, alias-resolved) name: itself, or the known activity it is
 * clearly a misspelling of. A new name is remembered at once so the next typo of it merges too.
 */
export async function canonicalActivity(db: Collections, name: string): Promise<string> {
  const names = await known(db);
  if (names.has(name)) return name;
  const fixed = name.length >= 5 ? closestActivity(name, [...names], 1) : null;
  if (fixed) return fixed;
  names.add(name);
  return name;
}

export async function canonicalActivities<T extends { activity: string }>(db: Collections, items: T[]): Promise<T[]> {
  const out: T[] = [];
  for (const i of items) out.push({ ...i, activity: await canonicalActivity(db, i.activity) }); // in order, so near-duplicates in one list merge
  return out;
}
