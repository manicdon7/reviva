import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { activityLabel, normaliseActivity } from '../../shared/api.js';
import { onboard, signIn, startApp, upload, weekQuests, type TestCtx } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

describe('activity names', () => {
  it('normalises, labels and rejects', () => {
    expect(normaliseActivity('  Rock   Climbing ')).toBe('rock climbing');
    expect(normaliseActivity('நடனம்')).toBe('நடனம்');
    expect(normaliseActivity('a')).toBeNull();
    expect(normaliseActivity('x'.repeat(31))).toBeNull();
    expect(normaliseActivity('<script>')).toBeNull();
    expect(activityLabel('rock climbing')).toBe('Rock Climbing');
    expect(activityLabel('hot-yoga')).toBe('Hot-Yoga');
  });
});

describe('any activity', () => {
  it('lets people follow as many activities as they like, merging near-duplicates', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      activity: `hobby number ${i}`,
      skillLevel: 'beginner' as const,
    }));
    const u = await signIn(t.app);
    const res = await t.app.inject({
      method: 'POST',
      url: '/v1/me/onboarding',
      headers: u.auth,
      payload: {
        username: `user${Math.random().toString(36).slice(2, 8)}`,
        name: 'Many Hobbies',
        interests: [...many, { activity: 'Hobby  Number 0', skillLevel: 'advanced' }],
        goal: { title: 'Try everything once', category: 'hobby number 3' },
        neverTried: null,
      },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().interests).toHaveLength(12);
    expect(res.json().interests[0]).toEqual({ activity: 'hobby number 0', skillLevel: 'advanced' }); // the latest choice wins

    const tooMany = Array.from({ length: 21 }, (_, i) => ({ activity: `thing ${i}`, skillLevel: 'beginner' }));
    const refuse = await t.app.inject({
      method: 'PUT',
      url: '/v1/me/interests',
      headers: u.auth,
      payload: { interests: tooMany },
    });
    expect(refuse.statusCode).toBe(400);
  });

  it('rejects unusable names with a readable message', async () => {
    const u = await signIn(t.app);
    for (const bad of ['x', '<b>hi</b>', 'a'.repeat(31)]) {
      const res = await t.app.inject({
        method: 'POST',
        url: '/v1/me/onboarding',
        headers: u.auth,
        payload: {
          username: `user${Math.random().toString(36).slice(2, 8)}`,
          name: 'Test',
          interests: [{ activity: bad, skillLevel: 'beginner' }],
          goal: { title: 'Anything goes', category: 'running' },
          neverTried: null,
        },
      });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.message).toMatch(/2 to 30 letters/);
    }
  });

  it('gives an activity with no library quests its own daily and weekly quests', async () => {
    const u = await onboard(t.app, [{ activity: 'Rock Climbing', skillLevel: 'beginner' }], {
      goal: { title: 'Climb a 6a route', category: 'rock climbing' },
    });
    const qs = await weekQuests(t.app, u);
    const daily = qs.find((q) => q.quest.type === 'daily');
    const weekly = qs.find((q) => q.quest.type === 'weekly');
    expect(daily?.quest.title).toBe('Practise Rock Climbing for 15 minutes');
    expect(weekly?.quest.title).toBe('Do Rock Climbing 3 times this week');
    expect(weekly?.quest.targetCount).toBe(3);
    expect(qs.find((q) => q.quest.type === 'stretch')?.quest.activity).not.toBe('rock climbing');
    // Asking again, or another person following it, does not duplicate the templates.
    await onboard(t.app, [{ activity: 'rock climbing', skillLevel: 'beginner' }]);
    expect(await t.db.quests.countDocuments({ activity: 'rock climbing', authorId: null })).toBe(2);
  });

  it('uses curated quests for the new suggested activities', async () => {
    const u = await onboard(t.app, [{ activity: 'yoga', skillLevel: 'beginner' }]);
    const qs = await weekQuests(t.app, u);
    expect(qs.find((q) => q.quest.type === 'daily')?.quest.activity).toBe('yoga');
    expect(await t.db.quests.countDocuments({ activity: 'yoga', generated: true })).toBe(0);
  });

  it('adds activities and changes the goal later, and quests follow', async () => {
    const u = await onboard(t.app, [{ activity: 'running', skillLevel: 'beginner' }]);
    const added = await t.app.inject({
      method: 'PUT',
      url: '/v1/me/interests',
      headers: u.auth,
      payload: {
        interests: [
          { activity: 'running', skillLevel: 'beginner' },
          { activity: 'Pottery', skillLevel: 'intermediate' },
        ],
      },
    });
    expect(added.json().interests.map((i: { activity: string }) => i.activity)).toEqual(['running', 'pottery']);

    const goal = await t.app.inject({
      method: 'PUT',
      url: '/v1/me/goal',
      headers: u.auth,
      payload: { title: 'Throw 5 bowls', category: 'Pottery' },
    });
    expect(goal.json().goal).toMatchObject({ title: 'Throw 5 bowls', category: 'pottery' });
    expect(
      await t.db.goals.countDocuments({ userId: new (await import('mongodb')).ObjectId(u.id), status: 'active' }),
    ).toBe(1);
    expect(
      (await t.app.inject({ method: 'PUT', url: '/v1/me/interests', headers: u.auth, payload: { interests: [] } }))
        .statusCode,
    ).toBe(400);
  });

  it('lists activities in use, most popular first, next to the suggestions', async () => {
    await onboard(t.app, [{ activity: 'kite flying', skillLevel: 'beginner' }]);
    await onboard(t.app, [{ activity: 'kite flying', skillLevel: 'beginner' }]);
    const u = await signIn(t.app);
    const list = (await t.app.inject({ method: 'GET', url: '/v1/activities', headers: u.auth })).json() as {
      name: string;
      count: number;
    }[];
    expect(
      list
        .slice(0, 2)
        .map((a) => a.name)
        .sort(),
    ).toEqual(['kite flying', 'rock climbing']);
    expect(list.slice(0, 2).every((a) => a.count === 2)).toBe(true);
    expect(list.map((a) => a.name)).toContain('swimming'); // suggestions stay even with no users
    expect(list.every((a, i) => i === 0 || list[i - 1]!.count >= a.count)).toBe(true);
    const idle = list.filter((a) => a.count === 0).map((a) => a.name);
    expect(idle.slice(0, 3)).toEqual(['swimming', 'badminton', 'cycling'].filter((n) => idle.includes(n)).slice(0, 3)); // suggested order, not A to Z
  });

  it('works end to end for a custom activity: post, filter the feed, host a meetup', async () => {
    const u = await onboard(t.app, [{ activity: 'kite flying', skillLevel: 'beginner' }]);
    const [daily] = await weekQuests(t.app, u);
    const post = await t.app.inject({
      method: 'POST',
      url: '/v1/posts',
      headers: u.auth,
      payload: {
        userQuestId: daily!.id,
        mediaId: await upload(t.app, u),
        caption: null,
        feelingTag: null,
        visibility: 'public',
        location: null,
      },
    });
    expect(post.statusCode).toBe(201);
    const feed = (
      await t.app.inject({ method: 'GET', url: '/v1/feed?activity=Kite%20Flying', headers: u.auth })
    ).json();
    expect(feed).toHaveLength(1);
    expect(feed[0].activity).toBe('kite flying');

    const meetup = await t.app.inject({
      method: 'POST',
      url: '/v1/meetups',
      headers: u.auth,
      payload: {
        activity: 'Kite Flying',
        title: 'Kites at the beach',
        placeName: 'Besant Nagar Beach',
        location: { lat: 13.0, lng: 80.27 },
        startsAt: '2026-12-20T01:30:00.000Z',
        maxPeople: 6,
        notes: null,
        beginnerFriendly: true,
        womenOnly: false,
      },
    });
    expect(meetup.statusCode).toBe(201);
    const list = (
      await t.app.inject({ method: 'GET', url: '/v1/meetups?activity=kite flying', headers: u.auth })
    ).json();
    expect(list).toHaveLength(1);
    const venues = (
      await t.app.inject({ method: 'GET', url: '/v1/venues?activity=kite flying&lat=13&lng=80.27', headers: u.auth })
    ).json();
    expect(venues).toEqual([]); // no suggested venues: the host types a public place
  });
});
