import { ObjectId } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ACTIVITY_IDS, CATALOG, activityLabel, normaliseActivity } from '../../shared/api.js';
import { allQuests } from '../src/seed/seed.js';
import { migrateLegacyActivities } from '../src/services/activities.js';
import { onboard, signIn, startApp, upload, weekQuests, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'PUT' | 'POST', url: string, u: { auth: Record<string, string> }, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });

describe('activity names', () => {
  it('normalises and labels', () => {
    expect(normaliseActivity('  Rock   Climbing ')).toBe('rock climbing');
    expect(normaliseActivity('a')).toBeNull();
    expect(normaliseActivity('<script>')).toBeNull();
    expect(activityLabel('rock climbing')).toBe('Rock Climbing');
  });
});

describe('the activity catalog', () => {
  it('is a big, tidy list with real safety guidance on the risky ones', () => {
    expect(ACTIVITY_IDS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(ACTIVITY_IDS).size).toBe(ACTIVITY_IDS.length);
    for (const e of CATALOG) {
      expect(e.id).toBe(e.id.toLowerCase());
      if (e.risk !== 'low') expect(e.tips.length, `${e.id} needs safety tips`).toBeGreaterThan(0);
    }
  });

  it('gives every activity a ladder of real quests', () => {
    const quests = allQuests();
    const titles = quests.map((q) => q[0]);
    expect(new Set(titles).size).toBe(titles.length);
    for (const id of ACTIVITY_IDS) {
      const mine = quests.filter((q) => q[1] === id);
      const count = (type: string, difficulty?: number) =>
        mine.filter((q) => q[2] === type && (difficulty === undefined || q[3] === difficulty)).length;
      expect(count('daily'), `${id} dailies`).toBeGreaterThanOrEqual(2);
      expect(count('daily', 1), `${id} easy dailies`).toBeGreaterThanOrEqual(1);
      expect(count('weekly'), `${id} weeklies`).toBeGreaterThanOrEqual(2);
      expect(count('stretch'), `${id} stretches`).toBeGreaterThanOrEqual(1);
    }
    for (const [title] of quests) {
      expect(title.length).toBeLessThanOrEqual(80);
      expect(title).toMatch(/^[A-Z]/);
    }
  });

  it('puts the first safety note into the description of risky quests', () => {
    const climbing = allQuests().filter((q) => q[1] === 'rock climbing');
    expect(climbing.length).toBeGreaterThan(5);
    for (const q of climbing) expect(q[6]).toContain('Safety:');
  });

  it('is what GET /activities returns, with category and risk', async () => {
    const u = await signIn(t.app);
    const list = (await call('GET', '/activities', u)).json() as { name: string; category: string; risk: string }[];
    expect(list.map((a) => a.name).sort()).toEqual([...ACTIVITY_IDS].sort());
    expect(list.find((a) => a.name === 'rock climbing')).toMatchObject({ category: 'outdoor', risk: 'high' });
  });
});

describe('only catalog activities are accepted', () => {
  const onboarding = (activity: string, username: string) => ({
    username,
    name: 'Some Person',
    interests: [{ activity, skillLevel: 'beginner' }],
    goal: { title: 'Do it every week', category: activity },
    neverTried: null,
  });

  it('turns away anything that is not on the list', async () => {
    const u = await signIn(t.app);
    const res = await call('POST', '/me/onboarding', u, onboarding('kite flying', 'kite_person'));
    expect(res.statusCode).toBe(400);
    expect(res.json().error.message).toMatch(/Pick an activity from the list/);
    for (const bad of ['<b>', 'x'.repeat(40), '']) {
      expect((await call('POST', '/me/onboarding', u, onboarding(bad, 'kite_person'))).statusCode).toBe(400);
    }
  });

  it('understands other names and fixes clear misspellings', async () => {
    const u = await signIn(t.app);
    const res = await call('POST', '/me/onboarding', u, {
      ...onboarding('Soccer', 'soccer_fan'),
      interests: [
        { activity: 'Soccer', skillLevel: 'beginner' },
        { activity: 'swiming', skillLevel: 'intermediate' },
      ],
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().interests.map((i: { activity: string }) => i.activity)).toEqual(['football', 'swimming']);
  });

  it('lets people follow up to 20, and no more', async () => {
    const many = ACTIVITY_IDS.slice(0, 21).map((activity) => ({ activity, skillLevel: 'beginner' }));
    const u = await onboard(t.app);
    expect((await call('PUT', '/me/interests', u, { interests: many.slice(0, 20) })).statusCode).toBe(200);
    expect((await call('PUT', '/me/interests', u, { interests: many })).statusCode).toBe(400);
    expect((await call('PUT', '/me/interests', u, { interests: [] })).statusCode).toBe(400);
  });

  it('applies to goals, meetups, custom quests and feed filters too', async () => {
    const u = await onboard(t.app);
    expect((await call('PUT', '/me/goal', u, { title: 'Fly a kite daily', category: 'kite flying' })).statusCode).toBe(
      400,
    );
    expect(
      (await call('PUT', '/me/goal', u, { title: 'Throw 5 bowls', category: 'Pottery' })).json().goal.category,
    ).toBe('pottery');
    expect(
      (await call('POST', '/user-quests', u, { title: 'Fly kites', activity: 'kite flying', targetCount: 2 }))
        .statusCode,
    ).toBe(400);
    expect((await call('GET', '/feed?activity=kite%20flying', u)).statusCode).toBe(400);
  });

  it('works end to end for a catalog activity: post, filter the feed, host a meetup', async () => {
    const u = await onboard(t.app, [{ activity: 'rock climbing', skillLevel: 'beginner' }]);
    const qs = await weekQuests(t.app, u);
    const daily = qs.find((q) => q.quest.type === 'daily')!;
    expect(daily.quest.activity).toBe('rock climbing');
    expect(daily.quest.risk).toBe('high');
    expect(daily.quest.safetyTips.length).toBeGreaterThan(0);
    await call('POST', `/user-quests/${daily.id}/accept`, u, { ackSafety: true });
    const post = await call('POST', '/posts', u, {
      userQuestId: daily.id,
      mediaId: await upload(t.app, u),
      caption: 'Top of the wall',
      feelingTag: null,
      visibility: 'public',
      location: null,
    });
    expect(post.statusCode).toBe(201);
    expect((await call('GET', '/feed?activity=rock%20climbing', u)).json()).toHaveLength(1);
    const meetup = await call('POST', '/meetups', u, {
      activity: 'volleyball',
      title: 'Beach volleyball',
      placeName: 'Marina Beach',
      location: { lat: 13.05, lng: 80.28 },
      startsAt: '2026-12-20T01:30:00.000Z',
      maxPeople: 8,
      notes: null,
      beginnerFriendly: true,
      womenOnly: false,
    });
    expect(meetup.statusCode).toBe(201);
  });
});

describe('older data is tidied once', () => {
  it('renames what maps onto the catalog, drops the rest, and sends people with nothing left back to onboarding', async () => {
    const mapped = await onboard(t.app);
    const lost = await onboard(t.app);
    const id = (u: { id: string }) => new ObjectId(u.id);
    await t.db.users.updateOne(
      { _id: id(mapped) },
      {
        $set: {
          interests: [
            { activity: 'swiming', skillLevel: 'beginner' },
            { activity: 'soccer', skillLevel: 'beginner' },
            { activity: 'kite flying', skillLevel: 'beginner' },
          ],
        },
      },
    );
    await t.db.goals.updateOne({ userId: id(mapped), status: 'active' }, { $set: { category: 'jogging' } });
    await t.db.users.updateOne(
      { _id: id(lost) },
      { $set: { interests: [{ activity: 'kite flying', skillLevel: 'beginner' }] } },
    );

    await migrateLegacyActivities(t.db);
    const after = await t.db.users.findOne({ _id: id(mapped) });
    expect(after!.interests.map((i) => i.activity)).toEqual(['swimming', 'football']);
    expect((await t.db.goals.findOne({ userId: id(mapped), status: 'active' }))!.category).toBe('running');
    const gone = await t.db.users.findOne({ _id: id(lost) });
    expect(gone!.interests).toEqual([]);
    expect(gone!.onboarded).toBe(false);
    expect(await migrateLegacyActivities(t.db)).toEqual({ users: 0, goals: 0, renamed: 0 }); // nothing left to do
  });
});
