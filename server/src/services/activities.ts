import { ACTIVITY_IDS, resolveCatalogActivity } from '../../../shared/api.js';
import type { Collections } from '../db.js';

/**
 * Activities used to be free text. Now people choose from the catalog, so older data is tidied once at
 * startup: names that are aliases or misspellings of a catalog activity are renamed, and anything else
 * is dropped from interests and goals. Someone left with no interests redoes onboarding. Safe to repeat.
 */
export async function migrateLegacyActivities(db: Collections) {
  const known = new Set(ACTIVITY_IDS);
  const stats = { users: 0, goals: 0, renamed: 0 };

  const used = (await db.users.distinct('interests.activity')) as string[];
  const legacy = used.filter((a) => !known.has(a));
  if (legacy.length === 0 && !(await db.goals.countDocuments({ category: { $nin: [...known] }, status: 'active' })))
    return stats;

  const users = await db.users.find({ 'interests.activity': { $nin: [...known] } }).toArray();
  for (const u of users) {
    const seen = new Map<string, (typeof u.interests)[number]>();
    for (const i of u.interests) {
      const name = resolveCatalogActivity(i.activity);
      if (name) seen.set(name, { ...i, activity: name });
    }
    const interests = [...seen.values()];
    await db.users.updateOne(
      { _id: u._id },
      { $set: { interests, ...(interests.length === 0 ? { onboarded: false } : {}) } },
    );
    stats.users += 1;
  }

  const goals = await db.goals.find({ category: { $nin: [...known] } }).toArray();
  for (const g of goals) {
    const name = resolveCatalogActivity(g.category);
    if (name) await db.goals.updateOne({ _id: g._id }, { $set: { category: name } });
    else await db.goals.updateOne({ _id: g._id }, { $set: { status: 'dropped' } });
    stats.goals += 1;
  }

  // Old posts, meetups and quests keep their wording unless it clearly maps onto the catalog.
  for (const collection of [db.posts, db.meetups, db.quests] as const) {
    const names = (await (collection as typeof db.posts).distinct('activity')) as string[];
    for (const old of names.filter((a) => !known.has(a))) {
      const name = resolveCatalogActivity(old);
      if (name) {
        await (collection as typeof db.posts).updateMany({ activity: old }, { $set: { activity: name } });
        stats.renamed += 1;
      }
    }
  }
  return stats;
}
