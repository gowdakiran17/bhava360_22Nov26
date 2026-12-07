import { beforeAll, expect, it } from 'vitest';
import {
  birthEpoch,
  localScheduleTime,
  type WesternEphemerisPort,
} from '../../packages/core/src';
import {
  createWesternHoroscopeEngine,
  createWesternReturnEngine,
  createWesternProgressionEngine,
  projectWesternHoroscope,
  type HoroscopeInput,
} from '../../packages/engine-western/src';
import { signs } from '../../packages/engine-western/src/method';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import natal from './western.json';
import { monthReference } from './western-horoscope.json';

let port: WesternEphemerisPort;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const input: HoroscopeInput = {
  ...natal.charts[0],
  timePrecision: 'known',
  period: 'month',
  localDate: '2024-03-12',
  viewerTimeZone: 'America/Los_Angeles',
};
const month = (overrides: Partial<HoroscopeInput> = {}) =>
  createWesternHoroscopeEngine(port).computeFacts({ ...input, ...overrides })
    .admin;
it.each(['new', 'full'] as const)(
  'aligns the %s Moon, natal separation and node flag with the independent Swiss scan',
  (kind) => {
    const ref = monthReference[kind],
      data = month({ localDate: ref.exactUtc.slice(0, 10) });
    const hit = data.lunations!.find(
      (l) => l.kind === kind && l.target === ref.target,
    )!;
    expect(
      Math.abs(Date.parse(hit.exactUtc) - Date.parse(ref.exactUtc)),
    ).toBeLessThan(60000);
    expect(hit.localDate).toBe(
      localScheduleTime(hit.exactUtc, input.viewerTimeZone).slice(0, 10),
    );
    expect(hit.longitude).toBeCloseTo(ref.longitude, 5);
    expect(hit.orbDegrees).toBeCloseTo(ref.orb, 5);
    expect(hit.eclipsePossible).toBe(ref.eclipse);
    expect(data.lunations!.every((l) => l.orbDegrees <= 3)).toBe(true);
    expect(
      projectWesternHoroscope({ admin: data }, 'en', new Set()),
    ).not.toHaveProperty('lunations');
  },
);
it('groups three retrograde exacts with separate in-orb passes and clips a continuing series at both edges', () => {
  const origin = birthEpoch('2024-03-01T00:00:00Z', 'UTC', 'known').jdUt;
  const mock: WesternEphemerisPort = {
    ...port,
    longitude(t, p, f) {
      const real = port.longitude(t, p, f);
      const day = t - origin;
      if (p === 'sun' && day < -1000)
        return { ...real, longitude: 180, speed: 0 };
      if (day >= 0 && p === 'jupiter') {
        const x = day - 15;
        return {
          ...real,
          longitude: 180 + 0.01 * x * (x * x - 100),
          speed: 0.01 * (3 * x * x - 100),
        };
      }
      if (day >= 0 && p === 'pluto')
        return { ...real, longitude: 180.25, speed: 0 };
      return real;
    },
  };
  const data = createWesternHoroscopeEngine(mock).computeFacts({
    ...input,
    viewerTimeZone: 'UTC',
  }).admin;
  const rows = data.series!.filter(
    (s) => s.target === 'sun' && s.aspect === 'conjunction',
  );
  const repeats = rows.find((s) => s.mover === 'jupiter')!;
  expect(repeats.passes).toHaveLength(3);
  expect(repeats.peakLocalDates).toEqual([
    '2024-03-06',
    '2024-03-16',
    '2024-03-26',
  ]);
  expect(repeats.clippedStart || repeats.clippedEnd).toBe(false);
  expect(rows.find((s) => s.mover === 'pluto')).toMatchObject({
    clippedStart: true,
    clippedEnd: true,
    startUtc: data.window.startUtc,
    endUtc: data.window.endUtc,
    peakUtc: [],
  });
  expect(
    data.items.every((i) =>
      ['sun', 'mercury', 'venus', 'mars'].includes(i.mover),
    ),
  ).toBe(true);
});
it('dates progressed Moon changes and uses the part 17 house and aspect frame', () => {
  const ref = monthReference.ingress;
  const data = month({ localDate: ref.exactUtc.slice(0, 10) });
  const line = data.progressedMoon!;
  const change = line.changes.find((c) => c.kind === 'sign')!;
  expect(change.value).toBe(signs[ref.sign]);
  expect(
    Math.abs(Date.parse(change.exactUtc) - Date.parse(ref.exactUtc)),
  ).toBeLessThan(60000);
  const base = {
    ...input,
    windowStartUtc: data.window.startUtc,
    windowEndUtc: data.window.endUtc,
  };
  for (const point of [line.start, line.end]) {
    const progression = createWesternProgressionEngine(port).computeFacts({
      ...base,
      instantUtc: point.exactUtc,
    }).admin;
    expect(point).toMatchObject({
      house: progression.positions.moon.house,
      sign: progression.positions.moon.sign,
    });
    if (point === line.start) {
      const ids = progression.contacts
        .filter((c) => c.mover === 'moon' && c.passes.length)
        .map((c) => c.target + '/' + c.aspect);
      expect(
        new Set(line.aspects.map((c) => c.target + '/' + c.aspect)),
      ).toEqual(new Set(ids));
    }
  }
});
it('uses part 26 for the return date and requires an explicit return location for its house', () => {
  const located = {
    returnLocation: { latitude: input.latitude, longitude: input.longitude },
  };
  const localDate = '2024-01-20';
  const data = month({ ...located, localDate });
  const solar = createWesternReturnEngine(port).computeFacts({
    ...input,
    ...located,
    windowStartUtc: data.window.startUtc,
    windowEndUtc: data.window.endUtc,
  }).admin.returnChart!;
  expect(data.returnTheme).toMatchObject({
    exactUtc: solar.instantUtc,
    sunHouse: solar.comparison!.sunHouse.returned,
  });
  expect(data.returnTheme!.sunHouse).toBeGreaterThan(0);
  expect(month({ localDate }).returnTheme?.sunHouse).toBeNull();
  expect(month({ localDate: '2024-04-01' })).not.toHaveProperty('returnTheme');
});
it('uses widened planet-only spans for Dev and keeps monthly fields off day and week', () => {
  const dev = natal.charts.find((c) => c.name === 'Dev')!;
  const data = month({ ...dev, timePrecision: 'unknown' });
  expect(data.series!.length).toBeGreaterThan(0);
  for (const s of data.series!) {
    expect(s.approximate).toBe(true);
    expect(s.orbDegrees).toBeGreaterThan(1);
    expect(s.exactUtc).toEqual([]);
    expect(['asc', 'mc']).not.toContain(s.target);
  }
  expect(
    data.lunations!.every((l) => l.target !== 'asc' && l.target !== 'mc'),
  ).toBe(true);
  expect(data).not.toHaveProperty('progressedMoon');
  expect(data).not.toHaveProperty('returnTheme');
  for (const period of ['day', 'week'] as const) {
    const shorter = month({ period });
    for (const key of ['series', 'lunations', 'progressedMoon', 'returnTheme'])
      expect(shorter).not.toHaveProperty(key);
  }
});
