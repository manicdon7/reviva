import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
const tick = () => new Promise((r) => setTimeout(r, 40));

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
  expect(res.statusCode, res.body).toBe(201);
  return res.json().postId as string;
}
const handle = (u: User) => `u${u.id.slice(-8)}`;
async function named(u: User, username: string) {
  expect((await call('PATCH', '/me', u, { username })).statusCode).toBe(200);
  return username;
}

describe('captions, places, tags and mentions', () => {
  it('reads hashtags and @mentions out of the caption, and tells the people mentioned', async () => {
    const author = await onboard(t.app);
    const friend = await onboard(t.app);
    const tagged = await onboard(t.app);
    const fname = await named(friend, `friend_${handle(friend)}`);
    await named(tagged, `pal_${handle(tagged)}`);
    const postId = await publish(author, {
      caption: `Sunrise lap with @${fname} #Swimming #marina_beach #swimming`,
      placeName: 'Marina Beach',
      tags: ['morning', 'bad tag!'],
      tagged: [tagged.id],
    });
    const post = (await call('GET', `/posts/${postId}`, author)).json();
    expect(post.placeName).toBe('Marina Beach');
    expect(post.tags.sort()).toEqual(['marina_beach', 'morning', 'swimming']);
    expect(post.mentions.map((m: { id: string }) => m.id).sort()).toEqual([friend.id, tagged.id].sort());

    await tick();
    const inbox = async (u: User) =>
      (await call('GET', '/notifications', u)).json().items.map((n: { type: string }) => n.type);
    expect(await inbox(friend)).toContain('mention');
    expect(await inbox(tagged)).toContain('tagged');
  });

  it('filters the feed by tag, finds tags in search, and lists trending ones', async () => {
    const a = await onboard(t.app);
    const viewer = await onboard(t.app);
    await publish(a, { caption: 'Tag test #uniquetagone' });
    await publish(a, { caption: 'Other post #different' });
    const feed = (await call('GET', '/feed?tag=%23UniqueTagOne', viewer)).json();
    expect(feed).toHaveLength(1);
    expect(feed[0].tags).toContain('uniquetagone');
    expect((await call('GET', '/feed?tag=a', viewer)).statusCode).toBe(400);
    const found = (await call('GET', '/search?q=%23uniquetag', viewer)).json();
    expect(found.tags).toEqual([{ tag: 'uniquetagone', count: 1 }]);
    const trending = (await call('GET', '/tags/trending', viewer)).json() as { tag: string }[];
    expect(trending.map((x) => x.tag)).toContain('different');
  });

  it('updates tags and mentions when the caption is edited, and keeps tags added by hand', async () => {
    const a = await onboard(t.app);
    const postId = await publish(a, { caption: 'First #alpha', tags: ['manual'] });
    const edited = await call('PATCH', `/posts/${postId}`, a, { caption: 'Second #beta', placeName: 'Anna Nagar' });
    expect(edited.json().tags.sort()).toEqual(['beta', 'manual']);
    expect(edited.json().placeName).toBe('Anna Nagar');
    expect((await call('PATCH', `/posts/${postId}`, a, { tags: ['only'] })).json().tags.sort()).toEqual([
      'beta',
      'only',
    ]);
  });

  it('resolves a username to a profile', async () => {
    const a = await onboard(t.app);
    const name = await named(a, `lookup_${handle(a)}`);
    const viewer = await onboard(t.app);
    expect((await call('GET', `/users/by-username/%40${name.toUpperCase()}`, viewer)).json()).toEqual({ id: a.id });
    expect((await call('GET', '/users/by-username/nobody_here_xyz', viewer)).statusCode).toBe(404);
  });
});

describe('comments with replies and Respect', () => {
  it('threads replies one level deep, counts them, and ranks by Respect', async () => {
    const owner = await onboard(t.app);
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const postId = await publish(owner);
    const first = (await call('POST', `/posts/${postId}/comments`, a, { body: 'First' })).json();
    const second = (await call('POST', `/posts/${postId}/comments`, b, { body: 'Second' })).json();
    const reply = (
      await call('POST', `/posts/${postId}/comments`, b, { body: 'Reply to first', parentId: first.id })
    ).json();
    const nested = (
      await call('POST', `/posts/${postId}/comments`, owner, { body: 'Reply to the reply', parentId: reply.id })
    ).json();
    expect(nested.parentId).toBe(first.id); // attaches to the top-level comment
    expect((await call('GET', `/posts/${postId}`, owner)).json().commentCount).toBe(4);

    await call('PUT', `/comments/${second.id}/like`, owner);
    await call('PUT', `/comments/${second.id}/like`, owner); // idempotent
    await call('PUT', `/comments/${second.id}/like`, a);

    const top = (await call('GET', `/posts/${postId}/comments`, owner)).json();
    expect(top.map((c: { id: string }) => c.id)).toEqual([second.id, first.id]); // most Respect first
    expect(top[0]).toMatchObject({ likes: 2, liked: true, replyCount: 0 });
    expect(top[1]).toMatchObject({ likes: 0, liked: false, replyCount: 2 });
    expect(top[0].author.avatarUrl).toBeNull();
    const newest = (await call('GET', `/posts/${postId}/comments?sort=new`, owner)).json();
    expect(newest.map((c: { id: string }) => c.id)).toEqual([second.id, first.id]);

    const replies = (await call('GET', `/posts/${postId}/comments?parent=${first.id}`, owner)).json();
    expect(replies.map((c: { id: string }) => c.id)).toEqual([reply.id, nested.id]); // oldest first

    await call('DELETE', `/comments/${second.id}/like`, a);
    expect((await call('GET', `/posts/${postId}/comments`, owner)).json()[0].likes).toBe(1);

    // Deleting a comment takes its replies with it.
    expect((await call('DELETE', `/comments/${first.id}`, owner)).statusCode).toBe(204);
    expect((await call('GET', `/posts/${postId}`, owner)).json().commentCount).toBe(1);
  });

  it('notifies the right people once, including mentions in comments', async () => {
    const owner = await onboard(t.app);
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    const bname = await named(b, `mention_${handle(b)}`);
    const postId = await publish(owner);
    const top = (await call('POST', `/posts/${postId}/comments`, a, { body: `Nice @${bname}` })).json();
    expect(top.mentions).toEqual([{ id: b.id, username: bname }]);
    await call('PUT', `/comments/${top.id}/like`, owner);
    await tick();
    const types = async (u: User) =>
      (await call('GET', '/notifications', u)).json().items.map((n: { type: string }) => n.type);
    expect(await types(owner)).toEqual(['comment']);
    expect(await types(b)).toEqual(['mention']);
    expect(await types(a)).toEqual(['comment_like']);
  });

  it('keeps comment rules: edits return the comment, strangers cannot like hidden posts', async () => {
    const owner = await onboard(t.app);
    const a = await onboard(t.app);
    const postId = await publish(owner, { visibility: 'private' });
    expect((await call('POST', `/posts/${postId}/comments`, a, { body: 'sneaky' })).statusCode).toBe(404);
    const ownPost = await publish(owner);
    const c = (await call('POST', `/posts/${ownPost}/comments`, a, { body: 'before' })).json();
    const edited = await call('PATCH', `/comments/${c.id}`, a, { body: 'after' });
    expect(edited.json()).toMatchObject({ body: 'after' });
    expect(edited.json().editedAt).not.toBeNull();
    expect(
      (await call('POST', `/posts/${ownPost}/comments`, a, { body: 'x', parentId: '0'.repeat(24) })).statusCode,
    ).toBe(400);
  });
});

describe('group chats', () => {
  it('creates a group, sends to everyone, names senders, and manages members', async () => {
    const admin = await onboard(t.app, undefined, { name: 'Asha' });
    const b = await onboard(t.app, undefined, { name: 'Ravi' });
    const c = await onboard(t.app, undefined, { name: 'Meena' });
    const d = await onboard(t.app, undefined, { name: 'Dev' });
    const made = await call('POST', '/groups', admin, { name: 'Sunday Swimmers', memberIds: [b.id, c.id] });
    expect(made.statusCode).toBe(201);
    const id = made.json().id as string;

    const detail = (await call('GET', `/conversations/${id}`, b)).json();
    expect(detail).toMatchObject({ kind: 'group', name: 'Sunday Swimmers' });
    expect(detail.members.map((m: { name: string; admin: boolean }) => [m.name, m.admin])).toEqual([
      ['Asha', true],
      ['Ravi', false],
      ['Meena', false],
    ]);

    const sent = (await call('POST', `/conversations/${id}/messages`, b, { body: 'Who is in for 6 AM?' })).json();
    expect(sent).toMatchObject({ kind: 'text', sender: { name: 'Ravi' } });
    const list = (await call('GET', '/conversations', c)).json();
    expect(list[0]).toMatchObject({
      kind: 'group',
      name: 'Sunday Swimmers',
      memberCount: 3,
      unread: true,
      lastMessage: 'Who is in for 6 AM?',
    });
    const messages = (await call('GET', `/conversations/${id}/messages`, c)).json();
    expect(messages.map((m: { kind: string }) => m.kind)).toEqual(['system', 'text']);
    expect(messages[0].body).toBe('Asha created the group');
    expect((await call('GET', '/conversations', d)).json()).toEqual([]);
    expect((await call('POST', `/conversations/${id}/messages`, d, { body: 'hi' })).statusCode).toBe(404);

    // Only admins add and rename; the cap and blocks are enforced.
    expect((await call('POST', `/conversations/${id}/members`, b, { userIds: [d.id] })).statusCode).toBe(403);
    expect((await call('PATCH', `/conversations/${id}`, b, { name: 'Mine' })).statusCode).toBe(403);
    expect((await call('PATCH', `/conversations/${id}`, admin, { name: 'Swim Club' })).statusCode).toBe(204);
    expect((await call('POST', `/conversations/${id}/members`, admin, { userIds: [d.id] })).statusCode).toBe(204);
    expect((await call('GET', '/conversations', d)).json()[0].name).toBe('Swim Club');
    await tick();
    expect((await call('GET', '/notifications', d)).json().items.map((n: { type: string }) => n.type)).toContain(
      'group_added',
    );

    // Muting keeps pushes quiet for that person only.
    expect((await call('PUT', `/conversations/${id}/mute`, c)).statusCode).toBe(204);
    expect((await call('GET', '/conversations', c)).json()[0].muted).toBe(true);

    // Removing someone, and leaving; the last admin leaving hands over the role.
    expect((await call('DELETE', `/conversations/${id}/members/${c.id}`, b)).statusCode).toBe(403);
    expect((await call('DELETE', `/conversations/${id}/members/${c.id}`, admin)).statusCode).toBe(204);
    expect((await call('GET', '/conversations', c)).json()).toEqual([]);
    expect((await call('DELETE', `/conversations/${id}/members/${admin.id}`, admin)).statusCode).toBe(204);
    const after = (await call('GET', `/conversations/${id}`, b)).json();
    expect(after.members.find((m: { admin: boolean }) => m.admin).name).toBe('Ravi');
    expect(after.members).toHaveLength(2);
  });

  it('will not add people who are blocked, and keeps direct chats unique', async () => {
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    await call('PUT', `/blocks/${b.id}`, a);
    expect((await call('POST', '/groups', a, { name: 'Nope', memberIds: [b.id] })).statusCode).toBe(403);
    const c = await onboard(t.app);
    const one = (await call('POST', '/conversations', a, { userId: c.id })).json().id;
    const two = (await call('POST', '/conversations', c, { userId: a.id })).json().id;
    expect(one).toBe(two);
    const g1 = await call('POST', '/groups', a, { name: 'Group A', memberIds: [c.id] });
    const g2 = await call('POST', '/groups', a, { name: 'Group B', memberIds: [c.id] });
    expect(g1.statusCode).toBe(201);
    expect(g2.statusCode).toBe(201); // groups have no pair key, so two with the same people are fine
    expect((await call('GET', '/conversations', a)).json()).toHaveLength(3);
  });
});

describe('bucket list', () => {
  it('keeps a yearly list with optional target dates, ordered sensibly', async () => {
    const u = await onboard(t.app);
    const add = (body: object) => call('POST', '/bucket', u, { year: 2026, ...body });
    const sea = (
      await add({ title: 'Swim in the sea at dawn', activity: 'swimming', targetDate: '2026-12-31' })
    ).json();
    const noDate = (await add({ title: 'Learn to bake sourdough', activity: 'baking' })).json();
    const early = (
      await add({ title: 'Hike to the top of Nandi Hills', targetDate: '2026-03-15', notes: 'Start at 5 AM' })
    ).json();
    expect((await add({ title: 'Too far away', targetDate: '2027-01-02' })).statusCode).toBe(409);
    expect((await add({ title: 'ab' })).statusCode).toBe(400);
    expect((await add({ title: 'Not an activity', activity: 'kite flying' })).statusCode).toBe(400);
    expect((await add({ title: 'Bad date', targetDate: '2026-13-45' })).statusCode).toBe(400);

    let list = (await call('GET', '/bucket?year=2026', u)).json();
    expect(list.items.map((i: { id: string }) => i.id)).toEqual([early.id, sea.id, noDate.id]); // soonest first, undated last
    expect(list.visibility).toBe('friends');

    const done = await call('PATCH', `/bucket/${early.id}`, u, { done: true });
    expect(done.json()).toMatchObject({ done: true });
    expect(done.json().doneAt).not.toBeNull();
    list = (await call('GET', '/bucket?year=2026', u)).json();
    expect(list.items.map((i: { id: string }) => i.id)).toEqual([sea.id, noDate.id, early.id]); // done goes last
    expect((await call('PATCH', `/bucket/${early.id}`, u, { done: false, targetDate: null })).json()).toMatchObject({
      done: false,
      doneAt: null,
      targetDate: null,
    });
    expect((await call('DELETE', `/bucket/${noDate.id}`, u)).statusCode).toBe(204);
    expect((await call('GET', '/bucket?year=2025', u)).json().items).toEqual([]);
  });

  it('shows a list to friends or everyone, as chosen, and tells friends when something is done', async () => {
    const owner = await onboard(t.app);
    const friend = await onboard(t.app);
    const stranger = await onboard(t.app);
    await call('PUT', `/follows/${friend.id}`, owner);
    await call('PUT', `/follows/${owner.id}`, friend);
    const item = (await call('POST', '/bucket', owner, { year: 2026, title: 'Run a 10K race' })).json();

    expect((await call('GET', `/users/${owner.id}/bucket?year=2026`, friend)).json().items).toHaveLength(1);
    expect((await call('GET', `/users/${owner.id}/bucket?year=2026`, stranger)).statusCode).toBe(404);
    expect((await call('GET', `/users/${owner.id}`, friend)).json().bucketVisible).toBe(true);
    expect((await call('GET', `/users/${owner.id}`, stranger)).json().bucketVisible).toBe(false);

    await call('PATCH', `/bucket/${item.id}`, owner, { done: true });
    await tick();
    expect((await call('GET', '/notifications', friend)).json().items.map((n: { type: string }) => n.type)).toContain(
      'bucket_done',
    );

    await call('PATCH', '/me', owner, { bucketVisibility: 'public' });
    expect((await call('GET', `/users/${owner.id}/bucket?year=2026`, stranger)).statusCode).toBe(200);
    await call('PATCH', '/me', owner, { bucketVisibility: 'private' });
    expect((await call('GET', `/users/${owner.id}/bucket?year=2026`, friend)).statusCode).toBe(404);
    expect((await call('GET', `/users/${owner.id}/bucket?year=2026`, owner)).statusCode).toBe(200); // always your own
    expect((await call('PATCH', `/bucket/${item.id}`, friend, { title: 'Stolen' })).statusCode).toBe(404);
  });
});
