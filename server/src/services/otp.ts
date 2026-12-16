import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { Config } from '../config.js';
import type { Collections } from '../db.js';
import { HttpError, badRequest } from '../lib/errors.js';

/** Sends and checks one-time sign-in codes. */
export interface OtpService {
  send(phone: string): Promise<void>;
  check(phone: string, code: string): Promise<boolean>;
}

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30 * 1000;

/** Twilio's reason (never the phone number) goes to the log, so a failed SMS can be diagnosed. */
async function logTwilioError(log: FastifyBaseLogger, step: string, res: Response) {
  const body = (await res.json().catch(() => ({}))) as { code?: number; message?: string };
  log.error({ step, status: res.status, twilioCode: body.code, twilioMessage: body.message }, 'Twilio Verify failed');
}

/** Production: Twilio Verify sends the SMS and checks the code. */
export function twilioOtp(cfg: NonNullable<Config['twilio']>, log: FastifyBaseLogger): OtpService {
  const auth = `Basic ${Buffer.from(`${cfg.accountSid}:${cfg.authToken}`).toString('base64')}`;
  const base = `https://verify.twilio.com/v2/Services/${cfg.serviceSid}`;
  const post = (path: string, body: Record<string, string>) =>
    fetch(`${base}/${path}`, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(body),
    });

  return {
    async send(phone) {
      const res = await post('Verifications', { To: phone, Channel: 'sms' });
      if (res.status === 429)
        throw new HttpError(429, 'rate_limited', 'Too many codes. Wait a few minutes and try again.');
      if (!res.ok) {
        await logTwilioError(log, 'send', res);
        throw new HttpError(502, 'sms_failed', 'We could not send the code. Try again.');
      }
    },
    async check(phone, code) {
      const res = await post('VerificationCheck', { To: phone, Code: code });
      if (res.status === 404) return false; // expired or already used
      if (!res.ok) {
        await logTwilioError(log, 'check', res);
        throw new HttpError(502, 'sms_failed', 'We could not check the code. Try again.');
      }
      const body = (await res.json()) as { status?: string };
      return body.status === 'approved';
    },
  };
}

/**
 * Development and tests: codes are stored hashed in MongoDB and printed to the server log,
 * or fixed to DEV_OTP_CODE when set. Never used in production (config refuses to start).
 */
export function devOtp(db: Collections, log: FastifyBaseLogger, fixedCode: string | null): OtpService {
  return {
    async send(phone) {
      const recent = await db.otps.findOne({ phone, sentAt: { $gt: new Date(Date.now() - RESEND_COOLDOWN_MS) } });
      if (recent) throw new HttpError(429, 'rate_limited', 'Wait 30 seconds before asking for another code.');
      const code = fixedCode ?? String(randomInt(0, 1_000_000)).padStart(6, '0');
      await db.otps.updateOne(
        { phone },
        {
          $set: {
            codeHash: sha(`${phone}:${code}`),
            attempts: 0,
            sentAt: new Date(),
            expiresAt: new Date(Date.now() + CODE_TTL_MS),
          },
        },
        { upsert: true },
      );
      log.warn({ phone: `…${phone.slice(-4)}` }, `DEV sign-in code: ${code}`);
    },
    async check(phone, code) {
      const otp = await db.otps.findOneAndUpdate({ phone }, { $inc: { attempts: 1 } }, { returnDocument: 'after' });
      if (!otp || otp.expiresAt < new Date()) return false;
      if (otp.attempts > MAX_ATTEMPTS)
        throw badRequest('Too many wrong codes. Ask for a new one.', 'too_many_attempts');
      const a = Buffer.from(otp.codeHash, 'hex');
      const b = Buffer.from(sha(`${phone}:${code}`), 'hex');
      const ok = a.length === b.length && timingSafeEqual(a, b);
      if (ok) await db.otps.deleteOne({ _id: otp._id });
      return ok;
    },
  };
}

/**
 * Closed beta: listed numbers sign in with one fixed code and no SMS (for example while Twilio is a
 * trial account). Every other number goes through the real service.
 */
export function withTestNumbers(real: OtpService, test: { code: string; phones: string[] } | null): OtpService {
  if (!test) return real;
  const listed = (phone: string) => test.phones.some((n) => phone === n || phone === `+91${n.replace(/^\+?91/, '')}`);
  return {
    async send(phone) {
      if (!listed(phone)) return real.send(phone);
    },
    async check(phone, code) {
      if (!listed(phone)) return real.check(phone, code);
      const a = Buffer.from(code);
      const b = Buffer.from(test.code);
      return a.length === b.length && timingSafeEqual(a, b);
    },
  };
}
