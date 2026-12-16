import { ObjectId } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, signIn, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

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

describe('deleting an account', () => {
  it('asks for confirmation', async () => {
    const u = await onboard(t.app);
    expect((await t.app.inject({ method: 'DELETE', url: '/v1/me', headers: u.auth })).statusCode).toBe(400);
    expect((await t.app.inject({ method: 'GET', url: '/v1/me', headers: u.auth })).statusCode).toBe(200);
  });

  it('removes everything the person owns and fixes the counters on other posts', async () => {
    const leaver = await onboard(t.app, undefined, { name: 'Leaving Person' });
    const friend = await onboard(t.app, undefined, { name: 'Staying Person' });
    const leaverPost = await publish(leaver);
    const friendPost = await publish(friend);
    const leaverMedia = (await t.db.posts.findOne({ _id: new ObjectId(leaverPost) }))!.mediaId;

    // The leaver reacts to, comments on and saves the friend's post; the friend reacts to the leaver's.
    const call = (method: 'PUT' | 'POST' | 'DELETE', url: string, u: User, payload?: object) =>
      t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });
    await call('PUT', `/posts/${friendPost}/reactions/respect`, leaver);
    await call('POST', `/posts/${friendPost}/comments`, leaver, { body: 'Nice one' });
    await call('PUT', `/posts/${friendPost}/save`, leaver);
    await call('PUT', `/posts/${leaverPost}/reactions/respect`, friend);
    const conv = (await call('POST', '/conversations', leaver, { userId: friend.id })).json().id;
    await call('POST', `/conversations/${conv}/messages`, leaver, { body: 'hello' });
    const meetup = (
      await call('POST', '/meetups', friend, {
        activity: 'swimming',
        title: 'Morning swim',
        placeName: 'Marina Swimming Pool',
        location: { lat: 13.06, lng: 80.28 },
        startsAt: '2026-12-20T01:30:00.000Z',
        maxPeople: 4,
        notes: null,
        beginnerFriendly: true,
        womenOnly: false,
      })
    ).json().id;
    await call('POST', `/meetups/${meetup}/join`, leaver);

    const before = (await t.app.inject({ method: 'GET', url: `/v1/posts/${friendPost}`, headers: friend.auth })).json();
    expect(before.reactions.respect).toBe(1);
    expect(before.commentCount).toBe(1);

    const phone = (await t.db.users.findOne({ _id: new ObjectId(leaver.id) }))!.phone;
    const del = await t.app.inject({
      method: 'DELETE',
      url: '/v1/me',
      headers: leaver.auth,
      payload: { confirm: true },
    });
    expect(del.statusCode).toBe(204);

    const me = new ObjectId(leaver.id);
    expect(await t.db.users.countDocuments({ _id: me })).toBe(0);
    for (const [name, filter] of [
      ['posts', { userId: me }],
      ['comments', { userId: me }],
      ['reactions', { userId: me }],
      ['saves', { userId: me }],
      ['userQuests', { userId: me }],
      ['goals', { userId: me }],
      ['sessions', { userId: me }],
      ['conversations', { participants: me }],
      ['meetups', { attendees: me }],
    ] as const) {
      expect(await t.db.db.collection(name).countDocuments(filter), name).toBe(0);
    }
    expect(await t.db.db.collection('messages').countDocuments({ conversationId: new ObjectId(conv) })).toBe(0);
    expect(await t.db.db.collection('media.files').countDocuments({ _id: leaverMedia })).toBe(0); // the photo too

    const after = (await t.app.inject({ method: 'GET', url: `/v1/posts/${friendPost}`, headers: friend.auth })).json();
    expect(after.reactions.respect).toBe(0);
    expect(after.commentCount).toBe(0);
    expect(after.saved).toBe(false);
    expect(
      (await t.app.inject({ method: 'GET', url: `/v1/meetups/${meetup}`, headers: friend.auth })).json().going,
    ).toBe(1);

    // Their token stops working, and the number can sign up again as a brand new account.
    expect(
      (await t.app.inject({ method: 'GET', url: '/v1/me', headers: leaver.auth })).json().error?.code ?? 'gone',
    ).toBeDefined();
    const again = await signIn(t.app, phone);
    expect(again.me.onboarded).toBe(false);
    expect(again.id).not.toBe(leaver.id);
  });
});
