import { beforeAll, expect, it } from 'vitest';
import {
  birthEpoch,
  type WesternEphemerisPort,
  calendarWindow,
} from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternHoroscopeEngine,
  natalForContacts,
  projectWesternHoroscope,
  type HoroscopeInput,
} from '../../packages/engine-western/src';
import { method } from '../../packages/engine-western/src/method';
import charts from './western.json';
import scan from './western-horoscope.json';

let port: Awaited<ReturnType<typeof createSwissEphemeris>>;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const input: HoroscopeInput = {
  ...charts.charts[0],
  timePrecision: 'known',
  period: 'day',
  localDate: '2025-03-09',
  viewerTimeZone: 'Asia/Kolkata',
};

it.each(scan.cases)(
  'matches independent civil boundaries for $localDate $period $viewerTimeZone',
  (row) => {
    const window = calendarWindow(
      row.localDate,
      row.period as HoroscopeInput['period'],
      row.viewerTimeZone,
    );
    expect(window.localStart).toBe(row.localStart);
    expect(window.localEnd).toBe(row.localEnd);
    expect(Date.parse(window.startUtc)).toBe(Date.parse(row.startUtc));
    expect(Date.parse(window.endUtc)).toBe(Date.parse(row.endUtc));
  },
);
it.each(scan.cases.filter((c) => c.period === 'day'))(
  'places Moon exacts in their natal house and viewer offset in $viewerTimeZone',
  (row) => {
    const { items, chapter, window } = createWesternHoroscopeEngine(
      port,
    ).computeFacts({ ...input, viewerTimeZone: row.viewerTimeZone }).admin;
    for (const ref of row.moonExacts) {
      const item = items.find(
        (i) => [i.mover, i.target, i.aspect].join('/') === ref.key,
      )!;
      expect(item.moonHouse).toBe(ref.moonHouse);
      expect(item.areas).toEqual(method().areas.house_areas[ref.moonHouse]);
      expect(item.exactLocal![0].slice(-6)).toBe(ref.exactLocal.slice(-6));
      expect(
        Math.abs(Date.parse(item.exactLocal![0]) - Date.parse(ref.exactLocal)),
      ).toBeLessThan(2000);
    }
    expect(chapter.length).toBeGreaterThan(0);
    for (const c of chapter) {
      expect(method().periodMovers.month).toContain(c.mover);
      expect(Date.parse(c.startUtc)).toBeGreaterThanOrEqual(
        Date.parse(window.startUtc),
      );
      expect(Date.parse(c.endUtc)).toBeLessThanOrEqual(
        Date.parse(window.endUtc),
      );
      expect(Date.parse(c.startUtc)).toBeLessThan(Date.parse(c.endUtc));
      expect(items.some((i) => i.mover === c.mover)).toBe(false);
    }
  },
);
it('includes a Mercury station close to natal Mercury in the weekly facts', () => {
  const { items } = createWesternHoroscopeEngine(port).computeFacts({
    ...input,
    period: 'week',
    localDate: '2042-01-29',
  }).admin;
  const station = items.find(
    (i) =>
      i.kind === 'station' && i.mover === 'mercury' && i.target === 'mercury',
  );
  expect(station?.dates).toEqual(['2042-01-30']);
  expect(station?.exactLocal).toHaveLength(1);
});
it('keeps Dev’s unknown-time contacts as widened spans with planet areas and approved copy', () => {
  const unknown: HoroscopeInput = {
    ...input,
    ...charts.charts.find((c) => c.name === 'Dev')!,
    timePrecision: 'unknown',
  };
  const facts = createWesternHoroscopeEngine(port).computeFacts(unknown);
  const { items, convention } = facts.admin;
  expect(convention.timeLabel).toBe('birth-time-not-known');
  const { noon } = natalForContacts(port, unknown);
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    expect(item.mover).not.toBe('moon');
    expect(noon.has(item.target)).toBe(true);
    expect(item.approximate).toBe(true);
    expect(item.orb).toBeCloseTo(
      method().transitOrb.degrees + noon.get(item.target)!.arc,
    );
    expect(item.windows?.length).toBeGreaterThan(0);
    expect(item).not.toHaveProperty('exactLocal');
    expect(item).not.toHaveProperty('moonHouse');
    expect(item.areas).toEqual(method().areas.planet_fallback[item.mover]);
  }
  const view = projectWesternHoroscope(
    facts,
    'en',
    new Set([
      'western.labels.birth-time-not-known',
      items[0].readingId,
      'western.labels.transit-contact',
      'western.labels.transit-mover-' + items[0].mover,
      'western.labels.natal-point-' + items[0].target,
      'western.labels.aspect-verb-' + items[0].aspect,
    ]),
  );
  expect(view.lines).toHaveLength(1);
  for (const row of view.lines)
    expect(Object.keys(row).sort()).toEqual(['dates', 'user_text']);
});

it('includes the opening Moon exact, excludes the closing exact and observes the short DST day', () => {
  const zone = 'America/Los_Angeles',
    start = birthEpoch('2025-03-09T08:00:00Z', 'UTC', 'known').jdUt;
  const mock: WesternEphemerisPort = {
    ...port,
    longitude(t, p, f) {
      const v = port.longitude(t, p, f);
      if (t < start - 1000 && (p === 'sun' || p === 'mars'))
        return { ...v, longitude: p === 'sun' ? 10 : 33, speed: 0 };
      if (t >= start && p === 'moon')
        return { ...v, longitude: 10 + 24 * (t - start), speed: 24 };
      return v;
    },
  };
  const engine = createWesternHoroscopeEngine(mock);
  const day = (localDate: string) =>
    engine
      .computeFacts({ ...input, localDate, viewerTimeZone: zone })
      .admin.items.filter(
        (i) => i.mover === 'moon' && i.aspect === 'conjunction',
      )
      .map((i) => i.target);
  expect(day('2025-03-09')).toContain('sun');
  expect(day('2025-03-09')).not.toContain('mars');
  expect(day('2025-03-10')).toContain('mars');
});

it('clips a slow chapter to its actual in-orb interval inside the day', () => {
  const start = birthEpoch('2025-03-08T18:30:00Z', 'UTC', 'known').jdUt;
  const mock: WesternEphemerisPort = {
    ...port,
    longitude(t, body, frame) {
      const result = port.longitude(t, body, frame);
      if (body === 'sun' && t < start - 1000)
        return { ...result, longitude: 10, speed: 0 };
      if (body === 'saturn' && t >= start)
        return { ...result, longitude: 8 + 4 * (t - start), speed: 4 };
      return result;
    },
  };
  const { chapter } =
    createWesternHoroscopeEngine(mock).computeFacts(input).admin;
  const span = chapter.find(
    (c) =>
      c.mover === 'saturn' && c.target === 'sun' && c.aspect === 'conjunction',
  )!;
  expect(
    Math.abs(Date.parse(span.startUtc) - Date.parse('2025-03-09T00:30:00Z')),
  ).toBeLessThan(2000);
  expect(
    Math.abs(Date.parse(span.endUtc) - Date.parse('2025-03-09T12:30:00Z')),
  ).toBeLessThan(2000);
});

it.each([
  [15, true],
  [30, false],
] as const)(
  'uses natal Moon at noon longitude %s only if its sign holds all day',
  (center, stable) => {
    const dev = charts.charts.find((c) => c.name === 'Dev')!;
    const noon = birthEpoch(dev.birthInstantUtc, dev.timeZone, 'unknown').jdUt;
    const mock: WesternEphemerisPort = {
      ...port,
      longitude(t, body, frame) {
        const result = port.longitude(t, body, frame);
        if (body === 'moon' && Math.abs(t - noon) < 1)
          return { ...result, longitude: center + 12 * (t - noon), speed: 12 };
        if (body === 'sun' && t > noon + 1000)
          return { ...result, longitude: center + 5, speed: 0 };
        return result;
      },
    };
    const { items } = createWesternHoroscopeEngine(mock).computeFacts({
      ...input,
      ...dev,
      timePrecision: 'unknown',
    }).admin;
    const contact = items.find(
      (i) =>
        i.target === 'moon' && i.mover === 'sun' && i.aspect === 'conjunction',
    );
    if (stable) {
      expect(contact?.orb).toBeCloseTo(13);
      expect(contact?.windows).toHaveLength(1);
    } else {
      expect(items.some((i) => i.target === 'moon')).toBe(false);
    }
  },
);
