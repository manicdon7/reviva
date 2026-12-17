import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, signIn, startApp, upload, weekQuests, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

const call = (method: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE', url: string, u: User, payload?: object) =>
  t.app.inject({ method, url: `/v1${url}`, headers: u.auth, payload });

async function publish(u: User, questIndex = 0, caption = 'Proof') {
  const quests = await weekQuests(t.app, u);
  const res = await call('POST', '/posts', u, {
    userQuestId: quests[questIndex]!.id,
    mediaId: await upload(t.app, u),
    caption,
    feelingTag: null,
    visibility: 'public',
    location: null,
  });
  expect(res.statusCode).toBe(201);
  return res.json() as { postId: string; progress: { progress: number; status: string; streak: number } };
}

describe('deleting a post takes its progress and streak back', () => {
  it('drops the streak and reopens a finished quest', async () => {
    const u = await onboard(t.app);
    const first = await publish(u);
    expect(first.progress.streak).toBe(1);
    expect(first.progress.status).toBe('completed'); // the daily quest needs one session

    expect((await call('DELETE', `/posts/${first.postId}`, u)).statusCode).toBe(204);
    const me = (await call('GET', '/me', u)).json();
    expect(me.streak.current).toBe(0);
    expect(me.streak.longest).toBe(0);
    expect(me.streak.lastCompletedOn).toBeNull();

    const [daily] = await weekQuests(t.app, u);
    expect(daily!.progress).toBe(0);
    expect(daily!.status).not.toBe('completed');
    const profile = (await call('GET', `/users/${u.id}`, u)).json();
    expect(profile.questCount).toBe(0);
    expect(profile.streak.current).toBe(0);
  });

  it('keeps the streak while another post still covers that day, and counts past days', async () => {
    const u = await onboard(t.app);
    // Two posts today (the second quest is the weekly one), so deleting one leaves the streak alone.
    const a = await publish(u, 0);
    const b = await publish(u, 1);
    await call('DELETE', `/posts/${b.postId}`, u);
    expect((await call('GET', '/me', u)).json().streak.current).toBe(1);
    await call('DELETE', `/posts/${a.postId}`, u);
    expect((await call('GET', '/me', u)).json().streak.current).toBe(0);
  });

  it('rebuilds a multi-day streak from what remains', async () => {
    const u = await onboard(t.app);
    const day1 = await publish(u, 0);
    t.clock.now = new Date(t.clock.now.getTime() + 24 * 3600_000);
    const day2 = await publish(u, 1);
    expect(day2.progress.streak).toBe(2);
    await call('DELETE', `/posts/${day2.postId}`, u);
    expect((await call('GET', '/me', u)).json().streak.current).toBe(1);
    await call('DELETE', `/posts/${day1.postId}`, u);
    expect((await call('GET', '/me', u)).json().streak.current).toBe(0);
    t.clock.now = new Date('2026-12-14T06:00:00Z');
  });
});

describe('editing', () => {
  it('lets only the author edit a post, and marks it edited', async () => {
    const u = await onboard(t.app);
    const other = await onboard(t.app);
    const { postId } = await publish(u, 0, 'First words');
    const before = (await call('GET', `/posts/${postId}`, u)).json();
    expect(before.editedAt).toBeNull();

    const res = await call('PATCH', `/posts/${postId}`, u, { caption: 'Better words', visibility: 'private' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ caption: 'Better words', visibility: 'private' });
    expect(res.json().editedAt).not.toBeNull();
    expect((await call('PATCH', `/posts/${postId}`, other, { caption: 'hijack' })).statusCode).toBe(404);
    expect((await call('GET', `/posts/${postId}`, other)).statusCode).toBe(404); // private now
  });

  it('edits and deletes comments with the right permissions', async () => {
    const owner = await onboard(t.app);
    const fan = await onboard(t.app);
    const stranger = await onboard(t.app);
    const { postId } = await publish(owner);
    await call('POST', `/posts/${postId}/comments`, fan, { body: 'Nise one' });
    await call('POST', `/posts/${postId}/comments`, stranger, { body: 'Hello' });
    const list = (await call('GET', `/posts/${postId}/comments`, owner)).json() as {
      id: string;
      author: { id: string };
    }[];
    const mine = list.find((c) => c.author.id === fan.id)!;
    const theirs = list.find((c) => c.author.id === stranger.id)!;

    expect((await call('PATCH', `/comments/${mine.id}`, fan, { body: 'Nice one' })).statusCode).toBe(204);
    expect((await call('PATCH', `/comments/${mine.id}`, stranger, { body: 'x' })).statusCode).toBe(404);
    const after = (await call('GET', `/posts/${postId}/comments`, owner)).json();
    expect(after.find((c: { id: string }) => c.id === mine.id)).toMatchObject({ body: 'Nice one' });
    expect(after.find((c: { id: string }) => c.id === mine.id).editedAt).not.toBeNull();

    expect((await call('DELETE', `/comments/${mine.id}`, stranger)).statusCode).toBe(404); // not theirs, not their post
    expect((await call('DELETE', `/comments/${mine.id}`, fan)).statusCode).toBe(204); // author
    expect((await call('DELETE', `/comments/${theirs.id}`, owner)).statusCode).toBe(204); // post owner moderates
    expect((await call('GET', `/posts/${postId}`, owner)).json().commentCount).toBe(0);
  });

  it('edits and unsends messages, keeping the chat preview right', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const conv = (await call('POST', '/conversations', a, { userId: b.id })).json().id;
    const m1 = (await call('POST', `/conversations/${conv}/messages`, a, { body: 'see you at 6' })).json();
    const m2 = (await call('POST', `/conversations/${conv}/messages`, a, { body: 'tpyo' })).json();

    const edited = await call('PATCH', `/messages/${m2.id}`, a, { body: 'typo fixed' });
    expect(edited.statusCode).toBe(200);
    expect(edited.json()).toMatchObject({ body: 'typo fixed' });
    expect(edited.json().editedAt).not.toBeNull();
    expect((await call('PATCH', `/messages/${m2.id}`, b, { body: 'nope' })).statusCode).toBe(404); // not the sender
    expect((await call('GET', '/conversations', b)).json()[0].lastMessage).toBe('typo fixed');

    expect((await call('DELETE', `/messages/${m2.id}`, b)).statusCode).toBe(404);
    expect((await call('DELETE', `/messages/${m2.id}`, a)).statusCode).toBe(204);
    const list = (await call('GET', `/conversations/${conv}/messages`, b)).json();
    expect(list.map((m: { id: string }) => m.id)).toEqual([m1.id]);
    expect((await call('GET', '/conversations', b)).json()[0].lastMessage).toBe('see you at 6');
  });

  it('lets the host edit a meetup but not below the number already going', async () => {
    const host = await onboard(t.app);
    const guest = await onboard(t.app);
    const id = (
      await call('POST', '/meetups', host, {
        activity: 'swimming',
        title: 'Morning swim',
        placeName: 'Marina Pool',
        location: { lat: 13.06, lng: 80.28 },
        startsAt: '2026-12-20T01:30:00.000Z',
        maxPeople: 4,
        notes: null,
        beginnerFriendly: true,
        womenOnly: false,
      })
    ).json().id;
    await call('POST', `/meetups/${id}/join`, guest);
    await call('POST', `/meetups/${id}/join`, await onboard(t.app));

    expect((await call('PATCH', `/meetups/${id}`, guest, { title: 'Mine now' })).statusCode).toBe(404);
    const res = await call('PATCH', `/meetups/${id}`, host, {
      title: 'Sunrise swim',
      startsAt: '2026-12-20T00:30:00.000Z',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ title: 'Sunrise swim', startsAt: '2026-12-20T00:30:00.000Z' });
    expect(t.pushes.some((p) => p.userId === guest.id && p.message.title === 'Meetup updated')).toBe(true);
    expect((await call('PATCH', `/meetups/${id}`, host, { maxPeople: 2 })).statusCode).toBe(409);
    expect((await call('PATCH', `/meetups/${id}`, host, { maxPeople: 6 })).json().maxPeople).toBe(6);
  });

  it('lets people rename or remove only quests they made', async () => {
    const u = await onboard(t.app);
    const made = (
      await call('POST', '/user-quests', u, {
        title: 'Swim 5 laps',
        activity: 'swimming',
        targetCount: 3,
        ackSafety: true,
      })
    ).json();
    const renamed = await call('PATCH', `/user-quests/${made.id}`, u, { title: 'Swim 8 laps', targetCount: 2 });
    expect(renamed.json().quest).toMatchObject({ title: 'Swim 8 laps', targetCount: 2 });

    const [library] = await weekQuests(t.app, u);
    expect((await call('PATCH', `/user-quests/${library!.id}`, u, { title: 'Mine' })).statusCode).toBe(403);
    expect((await call('DELETE', `/user-quests/${library!.id}`, u)).statusCode).toBe(403);

    expect((await call('DELETE', `/user-quests/${made.id}`, u)).statusCode).toBe(204);
    expect((await call('GET', `/user-quests/${made.id}`, u)).statusCode).toBe(404);
  });
});

describe('usernames', () => {
  it('are required, normalised and unique', async () => {
    const u = await signIn(t.app);
    const payload = {
      name: 'Name Person',
      interests: [{ activity: 'swimming', skillLevel: 'beginner' }],
      goal: { title: 'Swim every day', category: 'swimming' },
      neverTried: null,
    };
    expect((await call('POST', '/me/onboarding', u, { ...payload, username: 'no' })).statusCode).toBe(400);
    expect((await call('POST', '/me/onboarding', u, { ...payload, username: '1abc' })).statusCode).toBe(400);
    expect((await call('POST', '/me/onboarding', u, { ...payload, username: 'admin' })).statusCode).toBe(400);
    expect((await call('POST', '/me/onboarding', u, { ...payload, name: 'x', username: 'valid_one' })).statusCode).toBe(
      400,
    );

    const ok = await call('POST', '/me/onboarding', u, { ...payload, username: '@Priya.K' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().username).toBe('priya.k');

    const other = await signIn(t.app);
    expect((await call('POST', '/me/onboarding', other, { ...payload, username: 'PRIYA.k' })).statusCode).toBe(409);
    expect((await call('GET', '/usernames/priya.k', other)).json()).toMatchObject({ available: false });
    expect((await call('GET', '/usernames/priya.k', u)).json()).toMatchObject({ available: true }); // their own
    expect((await call('GET', '/usernames/fresh_name', other)).json()).toMatchObject({ available: true });
    expect((await call('GET', '/usernames/a', other)).json()).toMatchObject({ available: false });
  });

  it('can be changed, and the old one is released', async () => {
    const u = await onboard(t.app, undefined, { username: 'old_name' });
    expect((await call('PATCH', '/me', u, { username: 'new_name', city: 'Madurai' })).json()).toMatchObject({
      username: 'new_name',
      city: 'Madurai',
    });
    const other = await onboard(t.app);
    expect((await call('PATCH', '/me', other, { username: 'old_name' })).statusCode).toBe(200);
    expect((await call('PATCH', '/me', other, { username: 'new_name' })).statusCode).toBe(409);
  });

  it('are what search finds people by', async () => {
    const seeker = await onboard(t.app);
    await onboard(t.app, undefined, { name: 'Anita Raman', username: 'anita_runs' });
    await onboard(t.app, undefined, { name: 'Someone Else', username: 'zz_other' });

    const byHandle = (await call('GET', '/search?q=%40anita_runs', seeker)).json();
    expect(byHandle.people.map((p: { username: string }) => p.username)).toEqual(['anita_runs']);
    const partial = (await call('GET', '/search?q=anita_r', seeker)).json();
    expect(partial.people[0]).toMatchObject({ username: 'anita_runs', name: 'Anita Raman' });
    const typo = (await call('GET', '/search?q=anita_runz', seeker)).json();
    expect(typo.people.map((p: { username: string }) => p.username)).toContain('anita_runs');
    const byName = (await call('GET', '/search?q=raman', seeker)).json();
    expect(byName.people.map((p: { username: string }) => p.username)).toContain('anita_runs');
  });
});
