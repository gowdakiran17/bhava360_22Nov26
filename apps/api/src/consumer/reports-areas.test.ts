import { expect, it } from 'vitest';
import { buildReportsHub } from './reports';
import { buildAreaReport } from './reports-areas';
import type { HomeProfile } from './home';

const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: '1999-01-20T08:30:00Z', timeZone: 'Asia/Kolkata', timePrecision: 'known',
} satisfies HomeProfile;
const ravi = {
  ...asha, id: 'ravi', name: 'Ravi', city: 'Mysuru', latitude: 12.2958, longitude: 76.6394,
  birthInstantUtc: '1985-08-03T08:40:00Z',
} satisfies HomeProfile;
const options = {
  locale: 'en', environment: 'test', enabled: true, numerologyEnabled: true,
  approvedRules: new Set<string>(), pin: '2026-12-03',
} as const;

it('builds contiguous and personal area reports and reuses the same civil day result', async () => {
  for (const area of ['career', 'love-marriage', 'money', 'health'] as const) {
    const first = await buildAreaReport(asha, area, options);
    const second = await buildAreaReport(ravi, area, options);
    if (!first.feed || Array.isArray(first.feed) || !second.feed || Array.isArray(second.feed)) throw new Error('Missing area feed');
    expect(first.feed).not.toEqual(second.feed);
    expect(first.feed.chapter?.text).toBeTruthy();
    expect(first.feed.windows.length).toBeGreaterThanOrEqual(3);
    expect(first.feed.windows.length).toBeLessThanOrEqual(6);
    expect(first.feed.windows.slice(1).map(row => row.startUtc)).toEqual(first.feed.windows.slice(0, -1).map(row => row.endUtc));
    for (const { text } of first.feed.windows) expect(text).toMatch(/\b(may|can)\b/);
    expect(JSON.stringify(first)).not.toMatch(/transit|dasha|bindu|house \d|score|percent|✦/i);
    expect(await buildAreaReport(asha, area, options)).toBe(first);
  }
}, 15_000);

it('uses projected birth-date and Western readings and handles unavailable data', async () => {
  const numbers = await buildAreaReport(asha, 'numerology', options);
  expect(numbers.feed).toMatchObject([
    { key: 'life-path', value: 4, lines: expect.arrayContaining([expect.stringMatching(/structure/i)]) },
    { key: 'birthday', value: 2, lines: expect.arrayContaining([expect.any(String)]) },
  ]);
  expect(await buildAreaReport(asha, 'numerology', { ...options, numerologyEnabled: false }))
    .toMatchObject({ reason: 'flag', feed: null });
  const western = await buildAreaReport(asha, 'western', options);
  expect(western.feed).toEqual(['sun', 'moon', 'ascendant'].map(key => ({
    key, value: expect.any(String), lines: [expect.any(String)],
  })));
  const unknown = { ...asha, timePrecision: 'unknown' as const };
  expect(await buildAreaReport(unknown, 'western', options)).toMatchObject({
    feed: expect.arrayContaining([{ key: 'ascendant', value: null, lines: [] }]),
  });
  expect(await buildAreaReport(unknown, 'career', options)).toMatchObject({ reason: 'time', feed: null });
});

it('reports hub exposes disabled availability for the requested synthetic profile', async () => {
  expect(await buildReportsHub(asha, { ...options, enabled: false })).toMatchObject({
    profileId: asha.id, availabilityReason: 'disabled', feed: null,
  });
  expect(await buildReportsHub(ravi, options)).toMatchObject({
    profileId: ravi.id, availabilityReason: null, feed: expect.any(Object),
  });
});
