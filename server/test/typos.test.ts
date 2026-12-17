import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  SUGGESTED_ACTIVITIES,
  activityMatches,
  closestActivity,
  editDistance,
  resolveActivityAlias,
  resolveCatalogActivity,
} from '../../shared/api.js';
import { onboard, signIn, startApp, weekQuests, type TestCtx } from './helpers.js';

describe('typo helpers', () => {
  it('counts edits, including swapped letters', () => {
    expect(editDistance('swimming', 'swiming')).toBe(1);
    expect(editDistance('badminton', 'badmniton')).toBe(1); // swapped neighbours
    expect(editDistance('yoga', 'yoga')).toBe(0);
    expect(editDistance('', 'abc')).toBe(3);
  });

  it('suggests the activity someone probably meant, and nothing for unrelated words', () => {
    const known = SUGGESTED_ACTIVITIES;
    expect(closestActivity('swiming', known)).toBe('swimming');
    expect(closestActivity('badmiton', known)).toBe('badminton');
    expect(closestActivity('basketbal', known)).toBe('basketball');
    expect(closestActivity('meditaton', known)).toBe('meditation');
    expect(closestActivity('rock climing', known)).toBe('rock climbing');
    expect(closestActivity('swimming', known)).toBeNull(); // already right
    expect(closestActivity('kite flying', known)).toBeNull(); // not on the list
    expect(closestActivity('gym', known)).toBeNull(); // too short to guess
    expect(closestActivity('bad', known)).toBeNull();
    expect(closestActivity('tennix', known)).toBe('tennis');
  });

  it('understands other names', () => {
    expect(resolveActivityAlias('Soccer')).toBe('football');
    expect(resolveActivityAlias('  Ping  Pong ')).toBe('table tennis');
    expect(resolveActivityAlias('jogging')).toBe('running');
    expect(resolveActivityAlias('kite flying')).toBe('kite flying'); // aliases only; the catalog decides what is allowed
    expect(resolveCatalogActivity('kite flying')).toBeNull();
    expect(resolveCatalogActivity('Bharatanatyam')).toBe('classical dance');
    expect(resolveCatalogActivity('rock climing')).toBe('rock climbing');
    expect(resolveActivityAlias('<b>')).toBeNull();
    for (const target of Object.values(
      (globalThis as unknown as { ACTIVITY_ALIASES?: Record<string, string> }).ACTIVITY_ALIASES ?? {},
    )) {
      expect(SUGGESTED_ACTIVITIES as readonly string[]).toContain(target);
    }
  });

  it('matches search text loosely', () => {
    expect(activityMatches('swiming', 'swimming')).toBe(true);
    expect(activityMatches('climb', 'rock climbing')).toBe(true);
    expect(activityMatches('climing', 'rock climbing')).toBe(true);
    expect(activityMatches('soccer', 'football')).toBe(true);
    expect(activityMatches('yog', 'yoga')).toBe(true);
    expect(activityMatches('cricket', 'football')).toBe(false);
  });
});

let t: TestCtx;
beforeAll(async () => {
  t = await startApp();
});
afterAll(async () => {
  await t.stop();
});

describe('spelling mistakes on the server', () => {
  it('stores a misspelt known activity as the right one, and applies aliases', async () => {
    const u = await onboard(t.app, [
      { activity: 'Swiming', skillLevel: 'beginner' },
      { activity: 'Soccer', skillLevel: 'beginner' },
      { activity: 'swimming', skillLevel: 'intermediate' },
    ]);
    const me = (await t.app.inject({ method: 'GET', url: '/v1/me', headers: u.auth })).json();
    expect(me.interests.map((i: { activity: string }) => i.activity).sort()).toEqual(['football', 'swimming']);
    expect(me.goal.category).toBe('swimming');
    const qs = await weekQuests(t.app, u);
    expect(qs.find((q) => q.quest.type === 'daily')?.quest.activity).toBe('swimming');
  });

  it('finds activities and people even with a spelling mistake', async () => {
    await onboard(t.app, undefined, { name: 'Priya Nair' });
    const me = await onboard(t.app);
    const get = async (q: string) =>
      (await t.app.inject({ method: 'GET', url: `/v1/search?q=${q}`, headers: me.auth })).json();
    expect((await get('swiming')).activities[0]).toBe('swimming');
    expect((await get('soccer')).activities).toContain('football');
    expect((await get('priyaa')).people.map((p: { name: string }) => p.name)).toContain('Priya Nair');
    expect((await get('nayr')).people.map((p: { name: string }) => p.name)).not.toContain('Priya Nair');
  });
});
