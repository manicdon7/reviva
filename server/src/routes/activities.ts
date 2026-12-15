import type { FastifyInstance } from 'fastify';
import { SUGGESTED_ACTIVITIES, type ActivityInfo } from '../../../shared/api.js';
import type { Deps } from '../deps.js';

const LIMIT = 40;
const rank = (name: string) => {
  const i = (SUGGESTED_ACTIVITIES as readonly string[]).indexOf(name);
  return i === -1 ? SUGGESTED_ACTIVITIES.length : i;
};

/**
 * Every activity in use, most popular first, plus the suggested ones so a new community still sees
 * a full list. Feeds the filters and pickers in the app.
 */
export async function activityRoutes(app: FastifyInstance, { db }: Deps) {
  app.get('/activities', async (): Promise<ActivityInfo[]> => {
    const [interests, posts, meetups] = await Promise.all([
      db.users
        .aggregate<{ _id: string; n: number }>([
          { $unwind: '$interests' },
          { $group: { _id: '$interests.activity', n: { $sum: 1 } } },
        ])
        .toArray(),
      db.posts
        .aggregate<{ _id: string; n: number }>([
          { $match: { visibility: 'public' } },
          { $group: { _id: '$activity', n: { $sum: 1 } } },
        ])
        .toArray(),
      db.meetups.aggregate<{ _id: string; n: number }>([{ $group: { _id: '$activity', n: { $sum: 1 } } }]).toArray(),
    ]);
    const counts = new Map<string, number>(SUGGESTED_ACTIVITIES.map((a) => [a, 0]));
    for (const row of [...interests, ...posts, ...meetups]) counts.set(row._id, (counts.get(row._id) ?? 0) + row.n);
    return (
      [...counts]
        .map(([name, count]) => ({ name, count }))
        // Popular first; ties keep the suggested order, then fall back to A to Z.
        .sort((a, b) => b.count - a.count || rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
        .slice(0, LIMIT)
    );
  });
}
