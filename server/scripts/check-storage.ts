// Checks the Blomp credentials end to end, the way the app uses them: a signed upload URL, the file
// arriving, a ranged read, the proxy-style header-signed upload, and delete. Prints a verdict per step.
//   cd server && npm run check:storage        (reads BLOMP_* from server/.env)
import { Readable } from 'node:stream';
import { loadConfig } from '../src/config.js';
import { s3Storage } from '../src/services/storage.js';

const config = loadConfig({ ...process.env, NODE_ENV: 'test', MONGODB_URI: 'unused' });
if (!config.storage) {
  console.error('Set BLOMP_BUCKET, BLOMP_ACCESS_KEY and BLOMP_SECRET_KEY (see .env.example), then run again.');
  process.exit(1);
}
const storage = s3Storage(config.storage);
const key = `healthcheck/${Date.now()}.bin`;
const body = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200, 7)]);
let failed = false;
const step = async (name: string, run: () => Promise<string | void>) => {
  try {
    await run();
    console.log(`ok    ${name}`);
  } catch (e) {
    failed = true;
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : e}`);
  }
};

console.log(`Endpoint ${config.storage.endpoint}, region ${config.storage.region}, mode ${config.storage.mode}\n`);

await step('signed upload URL (what the phone uses in direct mode)', async () => {
  const url = await storage.signedUpload(key);
  const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'video/mp4' }, body });
  if (!res.ok) throw new Error(`PUT answered ${res.status} ${(await res.text()).slice(0, 200)}`);
});
await step('file arrived with the right size', async () => {
  const head = await storage.head(key);
  if (!head || head.size !== body.length)
    throw new Error(`expected ${body.length} bytes, got ${head?.size ?? 'nothing'}`);
});
await step('ranged read (what video seeking uses)', async () => {
  const obj = await storage.get(key, 'bytes=4-11');
  const chunks: Buffer[] = [];
  if (obj.body) for await (const c of obj.body) chunks.push(Buffer.from(c as Buffer));
  const text = Buffer.concat(chunks).toString('ascii');
  if (obj.status !== 206 || text !== 'ftypisom') throw new Error(`status ${obj.status}, got "${text}"`);
});
await step('streamed upload through the API (proxy mode)', async () => {
  await storage.put(`${key}.proxy`, Readable.from(body), body.length, 'video/mp4');
  const head = await storage.head(`${key}.proxy`);
  if (head?.size !== body.length) throw new Error('size mismatch');
});
await step('delete', async () => {
  await storage.delete(key);
  await storage.delete(`${key}.proxy`);
  if (await storage.head(key)) throw new Error('object still there');
});

console.log(
  failed
    ? '\nSome steps failed. If only the first one did, set BLOMP_UPLOAD_MODE=proxy so uploads go through the API.'
    : '\nAll good: Blomp storage is ready for photos and videos.',
);
process.exit(failed ? 1 : 0);
