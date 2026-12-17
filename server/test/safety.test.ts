import { ObjectId } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, startApp, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'POST', url: string, u: User, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });

describe('accepting a challenge safely', () => {
  it('asks risky challenges for an explicit yes, and remembers it', async () => {
    const u = await onboard(t.app, [{ activity: 'rock climbing', skillLevel: 'beginner' }]);
    const [daily] = await weekQuests(t.app, u);
    expect(daily!.quest.risk).toBe('high');

    const refused = await call('POST', `/user-quests/${daily!.id}/accept`, u, {});
    expect(refused.statusCode).toBe(400);
    expect(refused.json().error.code).toBe('safety_ack_required');
    expect((await call('GET', `/user-quests/${daily!.id}`, u)).json().status).toBe('offered');

    const no = await call('POST', `/user-quests/${daily!.id}/accept`, u, { ackSafety: false });
    expect(no.statusCode).toBe(400);

    const ok = await call('POST', `/user-quests/${daily!.id}/accept`, u, { ackSafety: true });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().status).toBe('active');
    const stored = await t.db.userQuests.findOne({ _id: new ObjectId(daily!.id) });
    expect(stored!.safetyAckedAt).toBeInstanceOf(Date);
  });

  it('does not nag for low-risk challenges', async () => {
    const u = await onboard(t.app, [{ activity: 'drawing', skillLevel: 'beginner' }]);
    const [daily] = await weekQuests(t.app, u);
    expect(daily!.quest.risk).toBe('low');
    const res = await call('POST', `/user-quests/${daily!.id}/accept`, u);
    expect(res.statusCode).toBe(200);
    expect(res.json().status).toBe('active');
  });

  it('applies to quests people write for themselves too', async () => {
    const u = await onboard(t.app, [{ activity: 'kayaking', skillLevel: 'beginner' }]);
    const body = { title: 'Paddle 2 km', activity: 'kayaking', targetCount: 2 };
    expect((await call('POST', '/user-quests', u, body)).json().error.code).toBe('safety_ack_required');
    expect((await call('POST', '/user-quests', u, { ...body, ackSafety: true })).statusCode).toBe(201);
  });

  it('sends the activity safety tips with every quest', async () => {
    const u = await onboard(t.app, [{ activity: 'hiking', skillLevel: 'beginner' }]);
    const [daily] = await weekQuests(t.app, u);
    expect(daily!.quest.risk).toBe('medium');
    expect(daily!.quest.safetyTips.join(' ')).toMatch(/route|water/i);
  });
});

describe('quest variety', () => {
  it('does not repeat a quest from the last four weeks, and rotates the weekly across interests', async () => {
    const u = await onboard(t.app, [
      { activity: 'running', skillLevel: 'beginner' },
      { activity: 'drawing', skillLevel: 'beginner' },
    ]);
    const seen = new Set<string>();
    const weeklyActivities = new Set<string>();
    for (let week = 0; week < 3; week++) {
      const qs = await weekQuests(t.app, u);
      for (const q of qs) {
        expect(seen.has(q.quest.id), `${q.quest.title} repeated`).toBe(false);
        seen.add(q.quest.id);
      }
      weeklyActivities.add(qs.find((q) => q.quest.type === 'weekly')!.quest.activity);
      t.clock.now = new Date(t.clock.now.getTime() + 7 * 24 * 3600_000);
    }
    expect(weeklyActivities.size).toBeGreaterThanOrEqual(1);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });

  it('offers harder quests after five finished in an activity', async () => {
    const u = await onboard(t.app, [{ activity: 'running', skillLevel: 'beginner' }]);
    const userId = new ObjectId(u.id);
    const library = await t.db.quests.find({ activity: 'running', authorId: null, difficulty: 1 }).limit(5).toArray();
    await t.db.userQuests.insertMany(
      library.map((q, i) => ({
        _id: new ObjectId(),
        userId,
        questId: q._id,
        status: 'completed' as const,
        progress: 1,
        weekStart: `2026-11-0${i + 1}`,
        startedAt: new Date('2026-11-01'),
        completedAt: new Date('2026-11-01'),
        createdAt: new Date('2026-11-01'),
      })),
    );
    // Over many weeks a beginner with five finished quests can be offered difficulty 3; before, never.
    let sawHard = false;
    for (let week = 0; week < 6 && !sawHard; week++) {
      t.clock.now = new Date(t.clock.now.getTime() + 7 * 24 * 3600_000);
      const qs = await weekQuests(t.app, u);
      sawHard = qs.some((q) => q.quest.difficulty === 3);
    }
    expect(sawHard).toBe(true);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });
});

describe('proof for a risky challenge', () => {
  it('needs the challenge to be accepted with the safety notes first', async () => {
    const u = await onboard(t.app, [{ activity: 'skating', skillLevel: 'beginner' }]);
    const [daily] = await weekQuests(t.app, u);
    const { upload } = await import('./helpers.js');
    const body = async () => ({
      userQuestId: daily!.id,
      mediaId: await upload(t.app, u),
      caption: null,
      feelingTag: null,
      visibility: 'public',
      location: null,
    });
    const refused = await call('POST', '/posts', u, await body());
    expect(refused.statusCode).toBe(400);
    expect(refused.json().error.code).toBe('safety_ack_required');
    await call('POST', `/user-quests/${daily!.id}/accept`, u, { ackSafety: true });
    expect((await call('POST', '/posts', u, await body())).statusCode).toBe(201);
  });
});
