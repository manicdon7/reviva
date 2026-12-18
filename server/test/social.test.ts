import { ObjectId } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { sendScheduledPushes } from '../src/services/scheduler.js';
import { createNotifier } from '../src/services/notify.js';
import { onboard, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE', url: string, u: User, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });
const notes = async (u: User) =>
  (await call('GET', '/notifications', u)).json() as {
    items: { type: string; text: string; read: boolean; url: string }[];
    unread: number;
  };

async function publish(u: User, extra: Record<string, unknown> = {}) {
  const [daily] = await weekQuests(t.app, u);
  const res = await call('POST', '/posts', u, {
    userQuestId: daily!.id,
    mediaId: await upload(t.app, u),
    caption: 'Proof',
    feelingTag: null,
    visibility: 'public',
    location: null,
    ...extra,
  });
  expect(res.statusCode).toBe(201);
  return res.json().postId as string;
}

describe('following and the friend circle', () => {
  it('follows, unfollows, counts, and finds friends (people who follow each other)', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    expect((await call('PUT', `/follows/${b.id}`, a)).statusCode).toBe(204);
    expect((await call('PUT', `/follows/${b.id}`, a)).statusCode).toBe(204); // idempotent
    expect((await call('PUT', `/follows/${a.id}`, a)).statusCode).toBe(400); // not yourself

    let profile = (await call('GET', `/users/${b.id}`, a)).json();
    expect(profile).toMatchObject({
      followerCount: 1,
      followingCount: 0,
      following: true,
      followsYou: false,
      isFriend: false,
    });
    expect((await call('GET', '/me', b)).json()).toMatchObject({ followerCount: 1 });
    expect((await call('GET', '/me/friends', a)).json()).toEqual([]);

    await call('PUT', `/follows/${a.id}`, b);
    profile = (await call('GET', `/users/${b.id}`, a)).json();
    expect(profile).toMatchObject({ following: true, followsYou: true, isFriend: true });
    expect((await call('GET', '/me/friends', a)).json().map((p: { id: string }) => p.id)).toEqual([b.id]);
    expect((await call('GET', `/users/${b.id}/followers`, a)).json().map((p: { id: string }) => p.id)).toEqual([a.id]);
    expect((await call('GET', `/users/${a.id}/following`, b)).json().map((p: { id: string }) => p.id)).toEqual([b.id]);

    await call('DELETE', `/follows/${b.id}`, a);
    expect((await call('GET', `/users/${b.id}`, a)).json()).toMatchObject({ following: false, isFriend: false });
  });

  it('ends following when someone is blocked, and refuses to follow a blocked person', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    await call('PUT', `/follows/${b.id}`, a);
    await call('PUT', `/follows/${a.id}`, b);
    await call('PUT', `/blocks/${b.id}`, a);
    expect(await t.db.follows.countDocuments({ followerId: { $in: [new ObjectId(a.id), new ObjectId(b.id)] } })).toBe(
      0,
    );
    expect((await call('PUT', `/follows/${a.id}`, b)).statusCode).toBe(404);
  });

  it('suggests people who share your activities, never ones you follow or blocked', async () => {
    const me = await onboard(t.app, [{ activity: 'chess', skillLevel: 'beginner' }]);
    const same = await onboard(t.app, [{ activity: 'chess', skillLevel: 'beginner' }]);
    const followed = await onboard(t.app, [{ activity: 'chess', skillLevel: 'beginner' }]);
    const other = await onboard(t.app, [{ activity: 'gardening', skillLevel: 'beginner' }]);
    await call('PUT', `/follows/${followed.id}`, me);
    const ids = (await call('GET', '/people/suggested', me)).json().map((p: { id: string }) => p.id);
    expect(ids).toContain(same.id);
    expect(ids).not.toContain(followed.id);
    expect(ids).not.toContain(other.id);
    expect(ids).not.toContain(me.id);
  });

  it('shows a Following feed with only the people you follow (and you)', async () => {
    const me = await onboard(t.app);
    const friend = await onboard(t.app);
    const stranger = await onboard(t.app);
    await call('PUT', `/follows/${friend.id}`, me);
    const friendPost = await publish(friend);
    await publish(stranger);
    const mine = await publish(me);
    const ids = (await call('GET', '/feed?scope=following', me)).json().map((p: { id: string }) => p.id);
    expect(ids.sort()).toEqual([friendPost, mine].sort());
    expect((await call('GET', '/feed', me)).json().length).toBeGreaterThanOrEqual(3);
  });
});

describe('notifications', () => {
  it('tells people about follows, Respect, comments and replies, and counts what is unread', async () => {
    const owner = await onboard(t.app);
    const fan = await onboard(t.app);
    const postId = await publish(owner);
    await call('PUT', `/follows/${owner.id}`, fan);
    await call('PUT', `/posts/${postId}/reactions/respect`, fan);
    const comment = (await call('POST', `/posts/${postId}/comments`, fan, { body: 'Great work' })).json();
    await call('POST', `/posts/${postId}/comments`, owner, { body: 'Thanks!', parentId: comment.id });
    await new Promise((r) => setTimeout(r, 50));

    const mine = await notes(owner);
    expect(mine.items.map((n) => n.type).sort()).toEqual(['comment', 'follow', 'respect'].sort());
    expect(mine.unread).toBe(3);
    expect(mine.items.find((n) => n.type === 'comment')!.url).toBe(`/post/${postId}`);
    expect((await notes(fan)).items.map((n) => n.type)).toEqual(['reply']);

    await call('POST', '/notifications/read', owner, {});
    expect((await notes(owner)).unread).toBe(0);
    expect((await call('GET', '/notifications/unread', owner)).json()).toEqual({ unread: 0 });
  });

  it('collapses Respect from several people into one row and keeps blocked people out', async () => {
    const owner = await onboard(t.app);
    const a = await onboard(t.app, undefined, { name: 'Asha' });
    const b = await onboard(t.app, undefined, { name: 'Ravi' });
    const c = await onboard(t.app);
    const postId = await publish(owner);
    await call('PUT', `/blocks/${c.id}`, owner);
    for (const u of [a, b, c]) await call('PUT', `/posts/${postId}/reactions/respect`, u);
    await new Promise((r) => setTimeout(r, 50));
    const list = (await notes(owner)).items.filter((n) => n.type === 'respect');
    expect(list).toHaveLength(1);
    expect(list[0]!.text).toContain('and 1 other gave Respect to your post');
  });

  it('respects the settings, and pushes only when the app is not open', async () => {
    const owner = await onboard(t.app);
    const fan = await onboard(t.app);
    await t.db.pushTokens.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(owner.id),
      token: 'ExponentPushToken[abc]',
      updatedAt: new Date(),
    });
    t.pushes.length = 0;
    await call('PUT', `/follows/${owner.id}`, fan);
    await new Promise((r) => setTimeout(r, 50));
    expect(t.pushes.filter((p) => p.userId === owner.id).map((p) => p.message.channelId)).toEqual(['social']);

    const off = await call('PUT', '/me/notification-settings', owner, { social: false });
    expect(off.json()).toMatchObject({ social: false, messages: true });
    expect((await call('GET', '/me', owner)).json().notificationSettings.social).toBe(false);
    const third = await onboard(t.app);
    t.pushes.length = 0;
    const before = (await notes(owner)).items.length;
    await call('PUT', `/follows/${owner.id}`, third);
    await new Promise((r) => setTimeout(r, 50));
    expect(t.pushes).toHaveLength(0);
    expect((await notes(owner)).items.length).toBe(before); // switched off: not even in the list
  });
});

describe('challenging a friend', () => {
  it('lets friends dare each other, and accepting adds the quest to the week', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const stranger = await onboard(t.app);
    await call('PUT', `/follows/${b.id}`, a);
    await call('PUT', `/follows/${a.id}`, b);
    const quest = await t.db.quests.findOne({ authorId: null, activity: 'drawing', type: 'weekly' });

    expect(
      (await call('POST', '/challenges', a, { toUserId: stranger.id, questId: quest!._id.toHexString() })).statusCode,
    ).toBe(403);
    const made = await call('POST', '/challenges', a, {
      toUserId: b.id,
      questId: quest!._id.toHexString(),
      note: 'You in?',
    });
    expect(made.statusCode).toBe(201);
    await new Promise((r) => setTimeout(r, 50));
    const inbox = await notes(b);
    const dare = inbox.items.find((n) => n.type === 'challenge');
    expect(dare!.text).toContain(quest!.title);
    const withChallenge = (await call('GET', '/notifications', b))
      .json()
      .items.find((n: { type: string }) => n.type === 'challenge');
    expect(withChallenge.challengeId).toBe(made.json().id);

    const accepted = await call('POST', `/challenges/${made.json().id}/accept`, b);
    expect(accepted.statusCode).toBe(200);
    expect((await call('GET', `/user-quests/${accepted.json().userQuestId}`, b)).json().quest.id).toBe(
      quest!._id.toHexString(),
    );
    expect((await call('POST', `/challenges/${made.json().id}/accept`, b)).statusCode).toBe(404); // only once
    await new Promise((r) => setTimeout(r, 50));
    expect((await notes(a)).items.map((n) => n.type)).toContain('challenge_accepted');
  });
});

describe('scheduled pushes', () => {
  it('sends the new-quests push once a week and a streak reminder once an evening', async () => {
    const u = await onboard(t.app);
    await t.db.pushTokens.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(u.id),
      token: 'ExponentPushToken[sched]',
      updatedAt: new Date(),
    });
    const notifier = createNotifier({
      db: t.db,
      push: { notify: (id, m) => t.pushes.push({ userId: id.toHexString(), message: m }) },
      hub: { isOnline: () => false, publish() {}, add() {} } as never,
      clock: () => t.clock.now,
    });
    t.pushes.length = 0;

    const earlyMonday = new Date('2026-12-14T01:00:00Z'); // 6:30 AM in India: too early
    expect(await sendScheduledPushes({ db: t.db, notify: notifier }, earlyMonday)).toEqual({ quests: 0, reminders: 0 });

    const monday = new Date('2026-12-14T04:00:00Z'); // 9:30 AM
    const first = await sendScheduledPushes({ db: t.db, notify: notifier }, monday);
    expect(first.quests).toBeGreaterThanOrEqual(1);
    await new Promise((r) => setTimeout(r, 80));
    const mine = t.pushes.filter((p) => p.userId === u.id);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.message.body).toContain('Your quests for this week are ready');
    expect(mine[0]!.message.channelId).toBe('quests');
    expect((await sendScheduledPushes({ db: t.db, notify: notifier }, monday)).quests).toBe(0); // not twice

    const evening = new Date('2026-12-14T13:00:00Z'); // 6:30 PM
    const second = await sendScheduledPushes({ db: t.db, notify: notifier }, evening);
    expect(second.reminders).toBeGreaterThanOrEqual(1);
    expect((await sendScheduledPushes({ db: t.db, notify: notifier }, evening)).reminders).toBe(0);
    const night = new Date('2026-12-14T19:00:00Z'); // 12:30 AM: reminders are for the evening only
    expect((await sendScheduledPushes({ db: t.db, notify: notifier }, night)).reminders).toBe(0);
  });
});
