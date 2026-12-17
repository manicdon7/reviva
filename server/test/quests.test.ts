import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, startApp, upload, weekQuests, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const post = async (user: Awaited<ReturnType<typeof onboard>>, userQuestId: string) =>
  t.app.inject({
    method: 'POST',
    url: '/v1/posts',
    headers: user.auth,
    payload: {
      userQuestId,
      mediaId: await upload(t.app, user),
      caption: 'Done',
      feelingTag: null,
      visibility: 'public',
      location: null,
    },
  });

describe('quest engine', () => {
  it('offers 1 daily, 1 weekly and 1 stretch quest that fit the person', async () => {
    const u = await onboard(t.app, [
      { activity: 'swimming', skillLevel: 'beginner' },
      { activity: 'running', skillLevel: 'advanced' },
    ]);
    const qs = await weekQuests(t.app, u);
    expect(qs.map((q) => q.quest.type)).toEqual(['daily', 'weekly', 'stretch']);
    const [daily, weekly, stretch] = qs;
    expect(daily!.quest.activity).toBe('swimming'); // the main goal comes first
    expect(['swimming', 'running']).toContain(weekly!.quest.activity); // weekly may rotate to another interest
    expect(daily!.quest.difficulty).toBeLessThanOrEqual(2); // beginner: never hard
    expect(['swimming', 'running']).not.toContain(stretch!.quest.activity); // something new
    expect(stretch!.quest.difficulty).toBe(1);
    expect(qs.every((q) => q.status === 'offered')).toBe(true);
  });

  it('is stable: asking again does not add more quests', async () => {
    const u = await onboard(t.app);
    const a = await weekQuests(t.app, u);
    const b = await weekQuests(t.app, u);
    expect(b.map((q) => q.id)).toEqual(a.map((q) => q.id));
  });

  it('swaps a skipped quest for a different one of the same type', async () => {
    const u = await onboard(t.app);
    const [daily] = await weekQuests(t.app, u);
    const res = await t.app.inject({ method: 'POST', url: `/v1/user-quests/${daily!.id}/skip`, headers: u.auth });
    const after = res.json() as Awaited<ReturnType<typeof weekQuests>>;
    const newDaily = after.find((q) => q.quest.type === 'daily');
    expect(newDaily).toBeDefined();
    expect(newDaily!.quest.id).not.toBe(daily!.quest.id);
  });

  it('only lets people see their own quests', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const [q] = await weekQuests(t.app, a);
    const res = await t.app.inject({ method: 'GET', url: `/v1/user-quests/${q!.id}`, headers: b.auth });
    expect(res.statusCode).toBe(404);
  });
});

describe('progress and streaks', () => {
  it('counts sessions, completes at the target, and never goes past it', async () => {
    const u = await onboard(t.app);
    const custom = await t.app.inject({
      method: 'POST',
      url: '/v1/user-quests',
      headers: u.auth,
      payload: { title: 'Swim 2 times', activity: 'swimming', targetCount: 2, ackSafety: true },
    });
    expect(custom.statusCode).toBe(201);
    const id = custom.json().id;

    const first = (await post(u, id)).json();
    expect(first.progress).toMatchObject({ status: 'active', progress: 1, target: 2 });
    const second = (await post(u, id)).json();
    expect(second.progress).toMatchObject({ status: 'completed', progress: 2 });
    const third = (await post(u, id)).json();
    expect(third.progress).toMatchObject({ status: 'completed', progress: 2 });
  });

  it('extends the streak once per India day and resets after a missed day', async () => {
    const u = await onboard(t.app);
    const [daily, weekly] = await weekQuests(t.app, u);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
    expect((await post(u, daily!.id)).json().progress.streak).toBe(1);
    expect((await post(u, weekly!.id)).json().progress.streak).toBe(1); // same day

    t.clock.now = new Date('2026-12-15T03:00:00Z'); // next India day
    expect((await post(u, weekly!.id)).json().progress.streak).toBe(2);

    t.clock.now = new Date('2026-12-17T03:00:00Z'); // skipped the 16th
    const reset = (await post(u, weekly!.id)).json().progress;
    expect(reset.streak).toBe(1);
    expect(reset.longest).toBe(2);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });

  it('uses India dates: 11 PM UTC is already the next day in Chennai', async () => {
    const u = await onboard(t.app);
    const [daily] = await weekQuests(t.app, u);
    t.clock.now = new Date('2026-12-14T17:00:00Z'); // 10:30 PM IST on the 14th
    await post(u, daily!.id);
    t.clock.now = new Date('2026-12-14T19:00:00Z'); // 00:30 IST on the 15th
    expect((await post(u, daily!.id)).json().progress.streak).toBe(2);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });

  it('refuses proof without a photo you uploaded', async () => {
    const u = await onboard(t.app);
    const other = await onboard(t.app);
    const [daily] = await weekQuests(t.app, u);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/posts',
      headers: u.auth,
      payload: {
        userQuestId: daily!.id,
        mediaId: await upload(t.app, other),
        caption: null,
        feelingTag: null,
        visibility: 'public',
        location: null,
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('missing_media');
  });
});
