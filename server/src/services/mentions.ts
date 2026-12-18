import type { ObjectId } from 'mongodb';
import { extractMentions, extractTags, normaliseTag } from '../../../shared/api.js';
import type { Collections } from '../db.js';
import { blockedIds } from './safety.js';

export const MAX_TAGS = 15;

/** Hashtags from the caption plus any added by hand, lowercase and without duplicates. */
export function tagsFor(caption: string | null | undefined, explicit: string[] = []): string[] {
  const out = new Set(extractTags(caption));
  for (const t of explicit) {
    const n = normaliseTag(t);
    if (n) out.add(n);
  }
  return [...out].slice(0, MAX_TAGS);
}

/**
 * Who a caption or comment points at: @usernames in the text (that belong to real people) and anyone
 * tagged by id. People who blocked the author, or the author blocked, are left out. The author is never in it.
 */
export async function resolveMentions(
  db: Collections,
  author: ObjectId,
  text: string | null | undefined,
  taggedIds: ObjectId[] = [],
) {
  const names = extractMentions(text);
  if (names.length === 0 && taggedIds.length === 0) return [];
  const blocked = await blockedIds(db, author);
  const users = await db.users
    .find(
      {
        onboarded: true,
        _id: { $nin: [author, ...blocked] },
        $or: [
          ...(names.length ? [{ username: { $in: names } }] : []),
          ...(taggedIds.length ? [{ _id: { $in: taggedIds } }] : []),
        ],
      },
      { projection: { username: 1, name: 1 } },
    )
    .limit(25)
    .toArray();
  const typed = new Set(names);
  return users.map((u) => ({
    id: u._id,
    username: u.username ?? '',
    name: u.name,
    /** Mentioned in the text (true) or only tagged in the photo (false). */
    inText: !!u.username && typed.has(u.username),
  }));
}
