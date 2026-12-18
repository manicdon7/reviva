import { randomBytes } from 'node:crypto';
import { z } from 'zod';

/** The certificate the sideloaded APK is signed with (Expo's debug key), for Android App Links. */
const DEBUG_CERT = 'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C';

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
    MONGODB_DB: z.string().min(1).default('reviva'),
    JWT_SECRET: z.string().optional(),
    TWILIO_ACCOUNT_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    TWILIO_VERIFY_SERVICE_SID: z.string().optional(),
    DEV_OTP_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('')),
    // Closed beta: these numbers sign in with TEST_OTP_CODE and no SMS. Both must be set.
    TEST_PHONES: z.string().optional(),
    TEST_OTP_CODE: z
      .string()
      .regex(/^\d{6}$/)
      .optional()
      .or(z.literal('')),
    // Blomp (S3-compatible) storage for photos and videos. Optional: without it, photos stay in MongoDB
    // and video upload is switched off. The bucket and keys come from your Blomp account.
    BLOMP_ENDPOINT: z.url().default('https://storage.blomp.com'),
    BLOMP_REGION: z.string().default('us-east-1'),
    BLOMP_BUCKET: z.string().optional(),
    BLOMP_ACCESS_KEY: z.string().optional(),
    BLOMP_SECRET_KEY: z.string().optional(),
    // direct: phones upload straight to Blomp. proxy: they upload through this API (use it if direct fails).
    BLOMP_UPLOAD_MODE: z.enum(['direct', 'proxy']).default('direct'),
    EXPO_ACCESS_TOKEN: z.string().optional(),
    CORS_ORIGINS: z.string().optional(),
    // Where the download page sends people (a public APK link). Defaults to public/release.json.
    APK_URL: z.url().optional().or(z.literal('')),
    SUPPORT_EMAIL: z.email().optional().or(z.literal('')),
    // SHA-256 fingerprints of the certificates that sign the Android app, comma separated, so shared
    // links open straight in the app (Android App Links). Defaults to the key the sideloaded APK uses.
    ANDROID_CERT_SHA256: z.string().optional(),
    // iPhone: the Apple Team ID (for Universal Links) and where to get the app (App Store or TestFlight link).
    // Your own TURN relay for calls (optional; Twilio's is used if these are empty and Twilio is set up).
    TURN_URLS: z.string().optional(),
    TURN_USERNAME: z.string().optional(),
    TURN_CREDENTIAL: z.string().optional(),
    IOS_TEAM_ID: z
      .string()
      .regex(/^[A-Z0-9]{10}$/)
      .optional()
      .or(z.literal('')),
    IOS_APP_URL: z.url().optional().or(z.literal('')),
  })
  .transform((env) => {
    const twilio =
      env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_VERIFY_SERVICE_SID
        ? {
            accountSid: env.TWILIO_ACCOUNT_SID,
            authToken: env.TWILIO_AUTH_TOKEN,
            serviceSid: env.TWILIO_VERIFY_SERVICE_SID,
          }
        : null;
    return {
      env: env.NODE_ENV,
      host: env.HOST,
      port: env.PORT,
      mongoUri: env.MONGODB_URI,
      mongoDb: env.MONGODB_DB,
      jwtSecret: env.JWT_SECRET ?? '',
      twilio,
      devOtpCode: env.DEV_OTP_CODE || null,
      testLogin:
        env.TEST_OTP_CODE && env.TEST_PHONES
          ? {
              code: env.TEST_OTP_CODE,
              phones: env.TEST_PHONES.split(',')
                .map((n) => n.replace(/[^\d+]/g, ''))
                .filter(Boolean),
            }
          : null,
      storage:
        env.BLOMP_BUCKET && env.BLOMP_ACCESS_KEY && env.BLOMP_SECRET_KEY
          ? {
              endpoint: env.BLOMP_ENDPOINT,
              region: env.BLOMP_REGION,
              bucket: env.BLOMP_BUCKET,
              accessKey: env.BLOMP_ACCESS_KEY,
              secretKey: env.BLOMP_SECRET_KEY,
              mode: env.BLOMP_UPLOAD_MODE,
            }
          : null,
      expoAccessToken: env.EXPO_ACCESS_TOKEN || null,
      apkUrl: env.APK_URL || null,
      supportEmail: env.SUPPORT_EMAIL || null,
      turn:
        env.TURN_URLS && env.TURN_USERNAME && env.TURN_CREDENTIAL
          ? {
              urls: env.TURN_URLS.split(',')
                .map((u) => u.trim())
                .filter(Boolean),
              username: env.TURN_USERNAME,
              credential: env.TURN_CREDENTIAL,
            }
          : null,
      iosTeamId: env.IOS_TEAM_ID || null,
      iosAppUrl: env.IOS_APP_URL || null,
      androidCerts: (env.ANDROID_CERT_SHA256 || DEBUG_CERT)
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
      // Web origins allowed to call the API, comma separated. The mobile app does not need this.
      corsOrigins: (env.CORS_ORIGINS ?? '')
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    };
  });

export type Config = z.infer<typeof schema>;

/** Reads and checks the environment once at startup. Fails fast with a readable message. */
export function loadConfig(source: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid server configuration:\n${lines}`);
  }
  const config = parsed.data;

  if (config.env === 'production') {
    if (config.jwtSecret.length < 32) throw new Error('JWT_SECRET must be at least 32 characters in production.');
    if (!config.twilio) throw new Error('Twilio Verify must be configured in production.');
  } else if (config.jwtSecret.length < 32) {
    // Fine for local work: tokens stop working when the server restarts.
    config.jwtSecret = randomBytes(48).toString('base64');
  }
  return config;
}
