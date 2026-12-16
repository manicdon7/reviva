import { MongoServerError, type ObjectId } from 'mongodb';
import { USERNAME_HINT, normaliseUsername, type UsernameCheck } from '../../../shared/api.js';
import type { Collections } from '../db.js';
import { badRequest, conflict } from '../lib/errors.js';

/** Is this username usable by this person? Taking their own current one counts as available. */
export async function checkUsername(db: Collections, input: string, me: ObjectId): Promise<UsernameCheck> {
  const username = normaliseUsername(input);
  if (!username) return { username: null, available: false, reason: USERNAME_HINT };
  const owner = await db.users.findOne({ username }, { projection: { _id: 1 } });
  if (owner && !owner._id.equals(me)) return { username, available: false, reason: 'That username is taken.' };
  return { username, available: true, reason: null };
}

/** Validates a username for a write; throws a readable 400 or 409. */
export function requireUsername(input: string): string {
  const username = normaliseUsername(input);
  if (!username) throw badRequest(USERNAME_HINT, 'invalid_username');
  return username;
}

export const usernameTaken = () => conflict('That username is taken.', 'username_taken');

/** The unique index is the real guard: two people choosing the same name at once cannot both win. */
export const isDuplicateKey = (e: unknown) => e instanceof MongoServerError && e.code === 11000;
