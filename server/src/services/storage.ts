import { Readable } from 'node:stream';
import { AwsClient } from 'aws4fetch';
import type { Config } from '../config.js';

/**
 * Where photos and videos live. Production uses Blomp (S3-compatible storage); development and tests
 * use memory. The API never keeps the bytes itself: uploads go straight to storage (or stream through
 * the API when `mode` is "proxy"), and reads stream back through the API so access checks always run.
 */
export type StoredObject = {
  status: number;
  headers: Record<string, string>;
  body: Readable | null;
};

export interface MediaStorage {
  /** direct: the phone uploads to a signed storage URL. proxy: the phone uploads to the API, which forwards it. */
  readonly mode: 'direct' | 'proxy';
  /** A short-lived signed URL the phone can PUT the file to. Only used in direct mode. */
  signedUpload(key: string): Promise<string>;
  put(key: string, body: Readable, size: number, contentType: string): Promise<void>;
  head(key: string): Promise<{ size: number } | null>;
  get(key: string, range?: string): Promise<StoredObject>;
  delete(key: string): Promise<void>;
}

const UPLOAD_URL_SECONDS = 15 * 60;

/** S3-compatible storage with path-style URLs (https://endpoint/bucket/key), which Blomp uses. */
export function s3Storage(cfg: NonNullable<Config['storage']>): MediaStorage {
  const aws = new AwsClient({
    accessKeyId: cfg.accessKey,
    secretAccessKey: cfg.secretKey,
    service: 's3',
    region: cfg.region,
  });
  const base = cfg.endpoint.replace(/\/+$/, '');
  const urlFor = (key: string) =>
    `${base}/${encodeURIComponent(cfg.bucket)}/${key.split('/').map(encodeURIComponent).join('/')}`;

  return {
    mode: cfg.mode,

    async signedUpload(key) {
      const url = new URL(urlFor(key));
      url.searchParams.set('X-Amz-Expires', String(UPLOAD_URL_SECONDS));
      const signed = await aws.sign(url.toString(), { method: 'PUT', aws: { signQuery: true, allHeaders: false } });
      return signed.url;
    },

    async put(key, body, size, contentType) {
      const res = await aws.fetch(urlFor(key), {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(size),
          'X-Amz-Content-Sha256': 'UNSIGNED-PAYLOAD',
        },
        body: Readable.toWeb(body) as unknown as ReadableStream,
        // Node needs this to send a streamed body.
        ...({ duplex: 'half' } as object),
      });
      if (!res.ok) throw new Error(`storage put failed: ${res.status}`);
    },

    async head(key) {
      const res = await aws.fetch(urlFor(key), { method: 'HEAD' });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`storage head failed: ${res.status}`);
      return { size: Number(res.headers.get('content-length') ?? 0) };
    },

    async get(key, range) {
      const res = await aws.fetch(urlFor(key), { headers: range ? { Range: range } : {} });
      const headers: Record<string, string> = {};
      for (const name of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag']) {
        const v = res.headers.get(name);
        if (v) headers[name] = v;
      }
      if (!res.ok && res.status !== 206) return { status: res.status === 404 ? 404 : 502, headers: {}, body: null };
      return { status: res.status, headers, body: res.body ? Readable.fromWeb(res.body as never) : null };
    },

    async delete(key) {
      const res = await aws.fetch(urlFor(key), { method: 'DELETE' });
      if (!res.ok && res.status !== 404) throw new Error(`storage delete failed: ${res.status}`);
    },
  };
}

/** For development and tests. Everything is lost when the process stops. */
export function memoryStorage(): MediaStorage & { objects: Map<string, { data: Buffer; contentType: string }> } {
  const objects = new Map<string, { data: Buffer; contentType: string }>();
  return {
    mode: 'proxy',
    objects,
    async signedUpload() {
      throw new Error('memory storage uploads through the API');
    },
    async put(key, body, _size, contentType) {
      const chunks: Buffer[] = [];
      for await (const chunk of body) chunks.push(Buffer.from(chunk as Buffer));
      objects.set(key, { data: Buffer.concat(chunks), contentType });
    },
    async head(key) {
      const o = objects.get(key);
      return o ? { size: o.data.length } : null;
    },
    async get(key, range): Promise<StoredObject> {
      const o = objects.get(key);
      if (!o) return { status: 404, headers: {}, body: null };
      const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
      if (m) {
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(Number(m[2]), o.data.length - 1) : o.data.length - 1;
        const slice = o.data.subarray(start, end + 1);
        return {
          status: 206,
          headers: {
            'content-type': o.contentType,
            'content-length': String(slice.length),
            'content-range': `bytes ${start}-${end}/${o.data.length}`,
            'accept-ranges': 'bytes',
          },
          body: Readable.from(slice),
        };
      }
      return {
        status: 200,
        headers: { 'content-type': o.contentType, 'content-length': String(o.data.length), 'accept-ranges': 'bytes' },
        body: Readable.from(o.data),
      };
    },
    async delete(key) {
      objects.delete(key);
    },
  };
}
