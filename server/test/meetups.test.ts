import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { onboard, startApp, type TestCtx, type User } from './helpers.js';

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

async function host(u: User, maxPeople: number) {
  const res = await t.app.inject({
    method: 'POST',
    url: '/v1/meetups',
    headers: u.auth,
    payload: {
      activity: 'badminton',
      title: 'Doubles at Nehru Stadium',
      placeName: 'Jawaharlal Nehru Indoor Stadium',
      location: { lat: 13.0855, lng: 80.271 },
      startsAt: '2026-12-20T01:30:00.000Z',
      maxPeople,
      notes: null,
      beginnerFriendly: true,
      womenOnly: false,
    },
  });
  expect(res.statusCode).toBe(201);
  return res.json().id as string;
}

const join = (u: User, id: string) => t.app.inject({ method: 'POST', url: `/v1/meetups/${id}/join`, headers: u.auth });

describe('meetups', () => {
  it('never overfills, even when people join at the same moment', async () => {
    const h = await onboard(t.app);
    const id = await host(h, 3); // host + 2
    const people = await Promise.all(Array.from({ length: 6 }, () => onboard(t.app)));
    const results = await Promise.all(people.map((p) => join(p, id)));
    expect(results.filter((r) => r.statusCode === 204)).toHaveLength(2);
    expect(results.filter((r) => r.statusCode === 409).every((r) => r.json().error.code === 'full')).toBe(true);

    const detail = (await t.app.inject({ method: 'GET', url: `/v1/meetups/${id}`, headers: h.auth })).json();
    expect(detail.going).toBe(3);
    expect(detail.attendees).toHaveLength(3);
    expect(t.pushes.filter((p) => p.userId === h.id)).toHaveLength(2); // host told about each join
  });

  it('joining twice is harmless, leaving frees the place, hosts cannot leave', async () => {
    const h = await onboard(t.app);
    const id = await host(h, 2);
    const a = await onboard(t.app);
    const b = await onboard(t.app);
    expect((await join(a, id)).statusCode).toBe(204);
    expect((await join(a, id)).statusCode).toBe(204);
    expect((await join(b, id)).statusCode).toBe(409);
    await t.app.inject({ method: 'POST', url: `/v1/meetups/${id}/leave`, headers: a.auth });
    expect((await join(b, id)).statusCode).toBe(204);
    expect((await t.app.inject({ method: 'POST', url: `/v1/meetups/${id}/leave`, headers: h.auth })).statusCode).toBe(
      409,
    );
  });

  it('refuses meetups in the past and joins after cancel', async () => {
    const h = await onboard(t.app);
    const past = await t.app.inject({
      method: 'POST',
      url: '/v1/meetups',
      headers: h.auth,
      payload: {
        activity: 'running',
        title: 'Morning run',
        placeName: 'Marina Beach',
        location: { lat: 13.04, lng: 80.28 },
        startsAt: '2026-12-01T00:00:00.000Z',
        maxPeople: 4,
        notes: null,
        beginnerFriendly: false,
        womenOnly: false,
      },
    });
    expect(past.statusCode).toBe(409);

    const id = await host(h, 4);
    const other = await onboard(t.app);
    expect(
      (await t.app.inject({ method: 'POST', url: `/v1/meetups/${id}/cancel`, headers: other.auth })).statusCode,
    ).toBe(404);
    await t.app.inject({ method: 'POST', url: `/v1/meetups/${id}/cancel`, headers: h.auth });
    expect((await join(other, id)).statusCode).toBe(410);
  });

  it('lists nearby meetups and suggests the closest public venues', async () => {
    const h = await onboard(t.app);
    await host(h, 4);
    const viewer = await onboard(t.app);
    await t.app.inject({
      method: 'PUT',
      url: '/v1/me/location',
      headers: viewer.auth,
      payload: { lat: 13.08, lng: 80.27 },
    });
    const list = (
      await t.app.inject({ method: 'GET', url: '/v1/meetups?activity=badminton', headers: viewer.auth })
    ).json();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].distanceKm).toBeLessThan(15);

    const venues = (
      await t.app.inject({
        method: 'GET',
        url: '/v1/venues?activity=badminton&lat=13.08&lng=80.27',
        headers: viewer.auth,
      })
    ).json();
    expect(venues[0].name).toBe('Jawaharlal Nehru Indoor Stadium');
  });
});
