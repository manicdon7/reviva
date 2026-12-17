import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

async function publish(u: User) {
  const [daily] = await weekQuests(t.app, u);
  const res = await t.app.inject({
    method: 'POST',
    url: '/v1/posts',
    headers: u.auth,
    payload: {
      userQuestId: daily!.id,
      mediaId: await upload(t.app, u),
      caption: 'Proof',
      feelingTag: null,
      visibility: 'public',
      location: null,
    },
  });
  return res.json().postId as string;
}

const get = async (u: User, url: string) => (await t.app.inject({ method: 'GET', url, headers: u.auth })).json();

describe('post details for the feed', () => {
  it('says whether the post finished its quest and who gave Respect last', async () => {
    const author = await onboard(t.app);
    const postId = await publish(author); // a 1-session daily quest, so this completes it
    const fan1 = await onboard(t.app, undefined, { name: 'Arun Kumar' });
    const fan2 = await onboard(t.app, undefined, { name: 'Meena Raj' });
    await t.app.inject({ method: 'PUT', url: `/v1/posts/${postId}/reactions/respect`, headers: fan1.auth });
    t.clock.now = new Date(t.clock.now.getTime() + 1000);
    await t.app.inject({ method: 'PUT', url: `/v1/posts/${postId}/reactions/respect`, headers: fan2.auth });

    const post = await get(author, `/v1/posts/${postId}`);
    expect(post.questCompleted).toBe(true);
    expect(post.reactions.respect).toBe(2);
    expect(post.respectBy).toBe('Meena Raj');
  });
});

describe('saving posts', () => {
  it('saves privately, idempotently, and lists most recent first', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const p1 = await publish(a);
    const p2 = await publish(b);
    const viewer = await onboard(t.app);

    for (const id of [p1, p2, p2]) {
      expect(
        (await t.app.inject({ method: 'PUT', url: `/v1/posts/${id}/save`, headers: viewer.auth })).statusCode,
      ).toBe(204);
      t.clock.now = new Date(t.clock.now.getTime() + 1000);
    }
    const saved = await get(viewer, '/v1/me/saved');
    expect(saved.map((p: { id: string }) => p.id)).toEqual([p2, p1]);
    expect(saved.every((p: { saved: boolean }) => p.saved)).toBe(true);
    expect((await get(a, `/v1/posts/${p1}`)).saved).toBe(false); // saves are per person

    await t.app.inject({ method: 'DELETE', url: `/v1/posts/${p2}/save`, headers: viewer.auth });
    expect((await get(viewer, '/v1/me/saved')).map((p: { id: string }) => p.id)).toEqual([p1]);

    // A deleted post leaves no save behind.
    await t.app.inject({ method: 'DELETE', url: `/v1/posts/${p1}`, headers: a.auth });
    expect(await get(viewer, '/v1/me/saved')).toEqual([]);
    expect(await t.db.saves.countDocuments({ postId: new (await import('mongodb')).ObjectId(p1) })).toBe(0);
  });
});

describe('search', () => {
  it('finds people by name and activities by text, never blocked people or yourself', async () => {
    const me = await onboard(t.app, [{ activity: 'rock climbing', skillLevel: 'beginner' }], {
      name: 'Searcher Person',
    });
    const found = await onboard(t.app, undefined, { name: 'Kavya Iyer' });
    const blocked = await onboard(t.app, undefined, { name: 'Kavin Blocked' });
    await t.app.inject({ method: 'PUT', url: `/v1/blocks/${blocked.id}`, headers: me.auth });

    const res = await get(me, '/v1/search?q=kav');
    expect(res.people.map((p: { id: string }) => p.id)).toContain(found.id);
    expect(res.people.map((p: { id: string }) => p.id)).not.toContain(blocked.id);
    expect((await get(me, '/v1/search?q=searcher')).people).toEqual([]);

    const acts = await get(me, '/v1/search?q=Climb');
    expect(acts.activities).toContain('rock climbing');
    expect((await get(me, '/v1/search?q=swim')).activities[0]).toBe('swimming');
    expect((await get(me, '/v1/search?q=a.*')).people).toEqual([]); // regex characters are literal
  });
});

describe('activity inbox and profile counts', () => {
  it('lists Respect and comments from others on your posts, newest first', async () => {
    const me = await onboard(t.app);
    const postId = await publish(me);
    const fan = await onboard(t.app, undefined, { name: 'Fan Person' });
    await t.app.inject({ method: 'PUT', url: `/v1/posts/${postId}/reactions/respect`, headers: fan.auth });
    t.clock.now = new Date(t.clock.now.getTime() + 1000);
    await t.app.inject({
      method: 'POST',
      url: `/v1/posts/${postId}/comments`,
      headers: fan.auth,
      payload: { body: 'Great work' },
    });
    await t.app.inject({ method: 'PUT', url: `/v1/posts/${postId}/reactions/respect`, headers: me.auth }); // your own: not listed

    const items = await get(me, '/v1/activity');
    expect(items.map((i: { kind: string }) => i.kind)).toEqual(['comment', 'respect']);
    expect(items[0]).toMatchObject({ actor: { name: 'Fan Person' }, body: 'Great work', postId });
  });

  it('counts completed quests and meetups on a profile', async () => {
    const me = await onboard(t.app);
    await publish(me);
    await t.app.inject({
      method: 'POST',
      url: '/v1/meetups',
      headers: me.auth,
      payload: {
        activity: 'swimming',
        title: 'Morning swim',
        placeName: 'Marina Swimming Pool',
        location: { lat: 13.06, lng: 80.28 },
        startsAt: '2026-12-20T01:30:00.000Z',
        maxPeople: 4,
        notes: null,
        beginnerFriendly: true,
        womenOnly: false,
      },
    });
    const profile = await get(me, `/v1/users/${me.id}`);
    expect(profile).toMatchObject({ questCount: 1, meetupCount: 1 });
    // Lifetime XP is the sum over finished quests, for levels in the app.
    expect(profile.xp).toBeGreaterThan(0);
    expect(profile.xp).toBe(
      profile.completedQuests.reduce((n: number, uq: { quest: { xp: number } }) => n + uq.quest.xp, 0),
    );
  });
});
