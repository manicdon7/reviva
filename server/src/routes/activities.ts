import type { FastifyInstance } from 'fastify';
import { CATALOG, type ActivityInfo } from '../../../shared/api.js';
import type { Deps } from '../deps.js';

/**
 * The activity catalog with how many people follow each, for filters and pickers. Always the full
 * list: people choose from it, and the everyday ones stay first until real numbers say otherwise.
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
    const counts = new Map<string, number>();
    for (const row of [...interests, ...posts, ...meetups]) counts.set(row._id, (counts.get(row._id) ?? 0) + row.n);
    return CATALOG.map((e, order) => ({
      order,
      info: { name: e.id, count: counts.get(e.id) ?? 0, category: e.category, risk: e.risk },
    }))
      .sort((a, b) => b.info.count - a.info.count || a.order - b.order)
      .map((r) => r.info);
  });
}
