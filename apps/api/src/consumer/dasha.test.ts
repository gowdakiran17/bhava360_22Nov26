import { createHash } from 'node:crypto';
import { resolveBirth } from '@bhava360/core';
import { expect, it } from 'vitest';
import { buildDasha } from './dasha';

const timeZone = 'Asia/Kolkata';
const now = new Date('2020-12-03T04:10:00Z');
const fixtures = [
  { id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timeZone, timePrecision: 'known' },
  { id: 'ravi', name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394,
    birthInstantUtc: resolveBirth('1985-08-03', '14:10', timeZone), timeZone, timePrecision: 'known' },
  { id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707,
    birthInstantUtc: resolveBirth('1995-01-05', '12:00', timeZone), timeZone, timePrecision: 'unknown' },
] as const;

const build = (profile: typeof fixtures[number], system?: string, instant = now) =>
  buildDasha(profile, 'en', new Set(), true, 'test', null, instant, undefined, system);

// SHA-256 of the serialized responses captured on origin/main before adding system selection.
it.each([
  [fixtures[0], '832e828624e4f2eb44c18a04e748110623399195a9857f3bd3359446cd4af49d'],
  [fixtures[1], '005887b36748c9d494a5f64e3f1288c2ca50d79941e69705b7ac3bf76bf9e39d'],
] as const)('preserves the Vimshottari response for %j', async (profile, before) => {
  const bytes = JSON.stringify(await build(profile));
  expect(createHash('sha256').update(bytes).digest('hex')).toBe(before);
  expect(JSON.stringify(await build(profile, 'vimshottari'))).toBe(bytes);
});

it.each(['yogini', 'chara'] as const)('projects personalized %s periods', async system => {
  const instant = new Date('2010-12-03T04:10:00Z');
  const [{ feed: asha }, { feed: ravi }] = await Promise.all(fixtures.slice(0, 2).map(p => build(p, system, instant)));
  expect(asha?.main).not.toEqual(ravi?.main);
  for (const feed of [asha!, ravi!]) {
    expect(feed.main).toMatchObject({ lord: expect.any(String), start: expect.any(String), end: expect.any(String) });
    expect(feed.nextMain).toMatchObject({ lord: expect.any(String), startUtc: expect.any(String), endUtc: expect.any(String) });
    expect(feed.overview).toEqual({ text: expect.stringMatching(/\b(?:may|can|tends to)\b/), aiLine: null });
    expect(feed.mainPeriods.length).toBeGreaterThan(0);
    expect(feed.finerPeriods).toEqual([]);
    expect(JSON.stringify(feed)).not.toMatch(/convention|verification|admin-only|witness|vedic\./i);
    if (system === 'chara') {
      expect(feed.mainPeriods[0]).toMatchObject({ years: expect.any(Number) });
      expect(feed.sub).toBeNull();
      expect(feed.subPeriods).toEqual([]);
      expect(feed.nextSub).toBeNull();
    } else {
      expect(feed.mainPeriods).toHaveLength(32);
      expect(feed.sub).toMatchObject({ lord: expect.any(String), start: expect.any(String), end: expect.any(String) });
      expect(feed.subPeriods).toHaveLength(8);
    }
  }
});

it('projects current and upcoming Yogini periods after the first cycle', async () => {
  const [, ravi] = fixtures;
  const { feed } = await build(ravi, 'yogini', new Date('2026-12-07T12:00:00Z'));
  expect(feed?.main).toMatchObject({ lord: expect.any(String) });
  expect(feed?.sub).toMatchObject({ lord: expect.any(String) });
  expect(feed?.nextMain).toMatchObject({ startUtc: feed?.main?.end });
});

it('withholds Chara for Dev and keeps the Moon-based fallback', async () => {
  const [, , dev] = fixtures;
  const [vimshottari, yogini, chara] = await Promise.all([build(dev), build(dev, 'yogini'), build(dev, 'chara')]);
  expect(vimshottari.feed?.missingBirthTime).toBe(true);
  expect(yogini.feed).toMatchObject({ missingBirthTime: true, main: null, sub: null, mainPeriods: [] });
  expect(chara.feed).toMatchObject({ missingBirthTime: true, main: null, sub: null, nextMain: null, mainPeriods: [] });
});

it.each(['', 'unsupported', 'kalachakra'])('rejects unsupported selection %j', async system => {
  await expect(build(fixtures[0], system)).rejects.toMatchObject({ status: 400 });
});

it('switches the active Yogini major at its exact end', async () => {
  const read = (at: Date) => build(fixtures[0], 'yogini', at);
  const { feed } = await read(now);
  const boundary = Date.parse(String(feed!.main!.end));
  expect((await read(new Date(boundary - 1))).feed?.main).toEqual(feed?.main);
  expect((await read(new Date(boundary))).feed?.main?.start).toBe(feed?.main?.end);
});

it('withholds conditional dates for an unknown birth time', async () => {
  const { feed } = await build(fixtures[2], 'ashtottari');
  expect(feed).toMatchObject({ missingBirthTime: true, main: null, sub: null, mainPeriods: [] });
});
