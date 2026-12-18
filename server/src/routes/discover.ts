import type { FastifyInstance } from 'fastify';
import type { ObjectId } from 'mongodb';
import { z } from 'zod';
import {
  SUGGESTED_ACTIVITIES,
  activityMatches,
  editDistance,
  normaliseActivity,
  normaliseTag,
  normaliseUsername,
  type ActivityItem,
  type SearchResult,
  type TagInfo,
} from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { notFound } from '../lib/errors.js';
import { avatarUrl, mediaUrl } from '../lib/mappers.js';
import { parse } from '../lib/validate.js';
import { blockedIds } from '../services/safety.js';
import { relations } from '../services/social.js';

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Explore's search, and the Activity inbox (Respect and comments on your posts). */
export async function discoverRoutes(app: FastifyInstance, { db }: Deps) {
  /** Public hashtags starting with `prefix`, with how many posts use them. */
  async function matchingTags(prefix: string): Promise<TagInfo[]> {
    const rows = await db.posts
      .aggregate<{ _id: string; n: number }>([
        { $match: { visibility: 'public', tags: { $regex: `^${escapeRegex(prefix)}` } } },
        { $unwind: '$tags' },
        { $match: { tags: { $regex: `^${escapeRegex(prefix)}` } } },
        { $group: { _id: '$tags', n: { $sum: 1 } } },
        { $sort: { n: -1, _id: 1 } },
        { $limit: 8 },
      ])
      .toArray();
    return rows.map((r) => ({ tag: r._id, count: r.n }));
  }

  /** What people are posting about lately. */
  app.get('/tags/trending', async (): Promise<TagInfo[]> => {
    const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
    const rows = await db.posts
      .aggregate<{ _id: string; n: number }>([
        { $match: { visibility: 'public', createdAt: { $gte: since }, tags: { $exists: true, $ne: [] } } },
        { $unwind: '$tags' },
        { $group: { _id: '$tags', n: { $sum: 1 } } },
        { $sort: { n: -1, _id: 1 } },
        { $limit: 12 },
      ])
      .toArray();
    return rows.map((r) => ({ tag: r._id, count: r.n }));
  });

  /** Opens a @mention: who is this username? */
  app.get<{ Params: { username: string } }>('/users/by-username/:username', async (req) => {
    const name = normaliseUsername(req.params.username);
    const user = name ? await db.users.findOne({ username: name, onboarded: true }, { projection: { _id: 1 } }) : null;
    if (!user || (await blockedIds(db, req.userId)).some((b) => b.equals(user._id))) throw notFound('This person');
    return { id: user._id.toHexString() };
  });

  app.get('/search', async (req): Promise<SearchResult> => {
    const { q } = parse(z.object({ q: z.string().trim().min(1).max(40) }), req.query);
    const handle = q.replace(/^@+/, '');
    const pattern = new RegExp(escapeRegex(handle || q), 'i');
    const blocked = await blockedIds(db, req.userId);

    const [people, followed] = await Promise.all([
      db.users
        .find(
          { $or: [{ username: pattern }, { name: pattern }], onboarded: true, _id: { $nin: [...blocked, req.userId] } },
          { projection: { name: 1, username: 1, avatarMediaId: 1, city: 1 } },
        )
        .limit(40)
        .toArray(),
      db.users.distinct('interests.activity') as Promise<string[]>,
    ]);

    // A username that starts with what was typed comes first, then other usernames, then names.
    const lead = (handle || q).toLowerCase();
    const rank = (u: { username?: string; name: string }) =>
      u.username === lead ? 0 : u.username?.startsWith(lead) ? 1 : u.username?.includes(lead) ? 2 : 3;
    people.sort((a, b) => rank(a) - rank(b) || (a.username ?? a.name).localeCompare(b.username ?? b.name));
    people.splice(20);

    // Activities: contains the text, an alias, or a likely typo ("swiming"). Exact starts first.
    const needle = normaliseActivity(q) ?? q.toLowerCase();
    const activities = [...SUGGESTED_ACTIVITIES]
      .filter((a) => activityMatches(q, a))
      .sort(
        (a, b) =>
          Number(!a.startsWith(needle)) - Number(!b.startsWith(needle)) ||
          editDistance(needle, a) - editDistance(needle, b) ||
          a.localeCompare(b),
      )
      .slice(0, 12);

    // People: if the plain search finds few, also try names that are a typo away ("priyaa" -> "Priya").
    if (people.length < 5 && needle.length >= 3) {
      const first = escapeRegex(needle[0]!);
      const near = await db.users
        .find(
          {
            $or: [{ name: new RegExp(`^${first}`, 'i') }, { username: new RegExp(`^${first}`, 'i') }],
            onboarded: true,
            _id: { $nin: [...blocked, req.userId, ...people.map((p) => p._id)] },
          },
          { projection: { name: 1, username: 1, avatarMediaId: 1, city: 1 } },
        )
        .limit(300)
        .toArray();
      const budget = needle.length <= 3 ? 0 : needle.length <= 8 ? 1 : 2;
      const typoMatches = near.filter((u) =>
        `${u.name} ${u.username ?? ''}`
          .toLowerCase()
          .split(/\s+/)
          .some(
            (word) =>
              editDistance(needle, word.slice(0, needle.length + 1)) <= budget || editDistance(needle, word) <= budget,
          ),
      );
      people.push(...typoMatches.slice(0, 10 - people.length));
    }

    const rel = await relations(
      db,
      req.userId,
      people.map((p) => p._id),
    );

    // Hashtags that start with what was typed ("#sun" or "sun"), most used first.
    const tagQuery = normaliseTag(q);
    const tags: TagInfo[] = tagQuery ? await matchingTags(tagQuery) : [];

    return {
      tags,
      people: people.map((p) => ({
        ...rel(p._id),
        id: p._id.toHexString(),
        name: p.name,
        username: p.username ?? null,
        avatarUrl: avatarUrl(p),
        city: p.city,
      })),
      activities,
    };
  });

  app.get('/activity', async (req): Promise<ActivityItem[]> => {
    const me = req.userId;
    const blocked = await blockedIds(db, me);
    const mine = await db.posts
      .find({ userId: me }, { projection: { mediaId: 1, thumbId: 1 } })
      .sort({ createdAt: -1 })
      .limit(200)
      .toArray();
    const postIds = mine.map((p) => p._id);
    const media = new Map(mine.map((p) => [p._id.toHexString(), p.thumbId ?? p.mediaId]));
    const others = { $nin: [...blocked, me] };

    const [respects, comments] = await Promise.all([
      db.reactions
        .find({ postId: { $in: postIds }, type: 'respect', userId: others })
        .sort({ createdAt: -1 })
        .limit(40)
        .toArray(),
      db.comments
        .find({ postId: { $in: postIds }, userId: others })
        .sort({ createdAt: -1 })
        .limit(40)
        .toArray(),
    ]);
    const actors = await db.users
      .find(
        { _id: { $in: [...respects, ...comments].map((r) => r.userId) } },
        { projection: { name: 1, avatarMediaId: 1 } },
      )
      .toArray();
    const actor = (id: ObjectId) => {
      const u = actors.find((a) => a._id.equals(id));
      return { id: id.toHexString(), name: u?.name ?? '', avatarUrl: u ? avatarUrl(u) : null };
    };

    const items: ActivityItem[] = [
      ...respects.map((r) => ({
        id: r._id.toHexString(),
        kind: 'respect' as const,
        actor: actor(r.userId),
        postId: r.postId.toHexString(),
        mediaUrl: mediaUrl(media.get(r.postId.toHexString())!),
        body: null,
        createdAt: r.createdAt.toISOString(),
      })),
      ...comments.map((c) => ({
        id: c._id.toHexString(),
        kind: 'comment' as const,
        actor: actor(c.userId),
        postId: c.postId.toHexString(),
        mediaUrl: mediaUrl(media.get(c.postId.toHexString())!),
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
    ];
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
  });
}
