import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { ObjectId } from 'mongodb';
import type { Tokens } from '../../../shared/api.js';
import type { Collections } from '../db.js';
import { unauthorized } from '../lib/errors.js';

const ACCESS_TTL = '15m';
const REFRESH_TTL_MS = 60 * 24 * 60 * 60 * 1000; // 60 days
const ISSUER = 'reviva';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export function tokenService(db: Collections, secret: string) {
  const key = new TextEncoder().encode(secret);

  async function issue(userId: ObjectId): Promise<Tokens> {
    const accessToken = await new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(userId.toHexString())
      .setIssuer(ISSUER)
      .setIssuedAt()
      .setExpirationTime(ACCESS_TTL)
      .sign(key);
    // Refresh tokens are opaque random strings; only their hash is stored.
    const refreshToken = randomBytes(32).toString('base64url');
    await db.sessions.insertOne({
      _id: new ObjectId(),
      userId,
      tokenHash: sha(refreshToken),
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      createdAt: new Date(),
    });
    return { accessToken, refreshToken };
  }

  return {
    issue,

    /** Returns the user id for a valid access token. */
    async verifyAccess(token: string): Promise<ObjectId> {
      try {
        const { payload } = await jwtVerify(token, key, { issuer: ISSUER, algorithms: ['HS256'] });
        if (!payload.sub || !ObjectId.isValid(payload.sub)) throw new Error('bad subject');
        return new ObjectId(payload.sub);
      } catch {
        throw unauthorized();
      }
    },

    /** Rotation: each refresh token works once and is replaced by a new pair. */
    async refresh(refreshToken: string): Promise<Tokens> {
      const session = await db.sessions.findOneAndDelete({ tokenHash: sha(refreshToken) });
      if (!session || session.expiresAt < new Date()) throw unauthorized();
      return issue(session.userId);
    },

    async revoke(refreshToken: string) {
      await db.sessions.deleteOne({ tokenHash: sha(refreshToken) });
    },
  };
}

export type TokenService = ReturnType<typeof tokenService>;
