import { ObjectId } from 'mongodb';
import { z } from 'zod';
import { badRequest, notFound } from './errors.js';

/** Parses input against a schema; the first problem becomes a 400 with a readable message. */
export function parse<T extends z.ZodType>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue?.path.join('.');
  throw badRequest(field ? `${field}: ${issue?.message}` : (issue?.message ?? 'Invalid request.'), 'validation');
}

/** Turns a route id into an ObjectId; malformed ids are treated as "not found". */
export function oid(id: string, what?: string): ObjectId {
  if (!ObjectId.isValid(id)) throw notFound(what);
  return new ObjectId(id);
}

export const objectIdString = z.string().refine((s) => ObjectId.isValid(s), 'must be an id');

export const coords = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const activity = z.enum(['swimming', 'badminton', 'cycling', 'running', 'drawing', 'gym']);

export const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
