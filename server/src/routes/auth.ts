import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { ObjectId } from 'mongodb';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Tokens, VerifyResponse } from '../../../shared/api.js';
import type { Deps } from '../deps.js';
import { badRequest } from '../lib/errors.js';
import { toMe } from '../lib/mappers.js';
import { parse } from '../lib/validate.js';

/** Indian mobile numbers in E.164 ("+919876543210"). Accepts "98765 43210" or "+91 98765 43210". */
export function normalisePhone(input: string): string {
  const parsed = parsePhoneNumberFromString(input, 'IN');
  if (!parsed?.isValid() || parsed.countryCallingCode !== '91')
    throw badRequest('Enter a valid Indian mobile number.', 'invalid_phone');
  return parsed.number;
}

const phoneBody = z.object({ phone: z.string().min(6).max(20) });
const verifyBody = phoneBody.extend({ code: z.string().regex(/^\d{6}$/, 'must be 6 digits') });
const refreshBody = z.object({ refreshToken: z.string().min(20).max(200) });

export async function authRoutes(app: FastifyInstance, { db, otp, tokens, clock }: Deps) {
  // Per-IP limits stay loose because many Indian mobile users share one carrier IP;
  // the per-number cooldown lives in the OTP service (and Twilio Verify adds its own).
  app.post('/auth/otp', { config: { rateLimit: { max: 20, timeWindow: '15 minutes' } } }, async (req, reply) => {
    const { phone } = parse(phoneBody, req.body);
    await otp.send(normalisePhone(phone));
    return reply.status(204).send();
  });

  app.post(
    '/auth/verify',
    { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } },
    async (req): Promise<VerifyResponse> => {
      const body = parse(verifyBody, req.body);
      const phone = normalisePhone(body.phone);
      if (!(await otp.check(phone, body.code))) throw badRequest('That code is wrong or has expired.', 'invalid_code');

      const user = await db.users.findOneAndUpdate(
        { phone },
        {
          $set: { verified: true },
          $setOnInsert: {
            _id: new ObjectId(),
            phone,
            name: '',
            bio: null,
            avatarMediaId: null,
            city: 'Chennai',
            location: null,
            neverTried: null,
            onboarded: false,
            interests: [],
            streak: { current: 0, longest: 0, lastCompletedOn: null },
            createdAt: clock(),
          },
        },
        { upsert: true, returnDocument: 'after' },
      );
      if (!user) throw new Error('user upsert returned nothing');
      const goal = await db.goals.findOne({ userId: user._id, status: 'active' });
      return { ...(await tokens.issue(user._id)), me: toMe(user, goal) };
    },
  );

  app.post(
    '/auth/refresh',
    { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } },
    async (req): Promise<Tokens> => {
      const { refreshToken } = parse(refreshBody, req.body);
      return tokens.refresh(refreshToken);
    },
  );

  app.post('/auth/logout', async (req, reply) => {
    const { refreshToken } = parse(refreshBody, req.body);
    await tokens.revoke(refreshToken);
    return reply.status(204).send();
  });
}
