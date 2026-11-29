import { beforeAll, expect, it } from 'vitest';
import { utcNanoseconds } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicTransitAreaEngine,
  projectVedicTransitAreas,
  type VedicTransitAreaInput,
} from '../../packages/engine-vedic/src';
import gold from './vedic-transit-areas.json';

const asha = {
  birthInstantUtc: '1992-03-12T00:10:00Z',
  latitude: 12.97,
  longitude: 77.59,
  timeZone: 'Asia/Kolkata',
  timePrecision: 'known' as const,
};
let engine: ReturnType<typeof createVedicTransitAreaEngine>;
beforeAll(async () => {
  engine = createVedicTransitAreaEngine(await createSwissEphemeris());
});
function query(start: string, overrides: Partial<VedicTransitAreaInput> = {}) {
  return engine.computeFacts({
    ...asha,
    areas: ['career'],
    windowStartUtc: start,
    windowEndUtc: start.slice(0, 10) + 'T23:59:59Z',
    ...overrides,
  });
}
it.each(Object.values(gold.samples))(
  'matches independent career predicates for both frames at $at',
  (sample) => {
    const r = query(sample.at),
      a = r.areas[0];
    const active = (c: { startUtc: string; endUtc: string }) =>
      utcNanoseconds(c.startUtc) <= utcNanoseconds(sample.at) &&
      utcNanoseconds(sample.at) < utcNanoseconds(c.endUtc);
    const support = a.support.filter(active),
      challenge = a.challenge.filter(active),
      watches = a.watches.filter(active);
    const key = (c: { body: string; reference: string }) =>
      [c.body, c.reference].join('/');
    const all = new Map([...support, ...challenge].map((c) => [key(c), c]));
    const result = [...all.values()].map((c) => ({
      reference: c.reference,
      body: c.body,
      house: c.house,
      stance: c.stance,
      support: support
        .filter((v) => key(v) === key(c))
        .flatMap((v) => v.reasons)
        .sort(),
      challenge: challenge
        .filter((v) => key(v) === key(c))
        .flatMap((v) => v.reasons)
        .sort(),
    }));
    const sort = (
      a: { body: string; reference: string },
      b: { body: string; reference: string },
    ) => key(a).localeCompare(key(b));
    expect(result.sort(sort)).toEqual([...sample.rows].sort(sort));
    expect(watches.map(key).sort()).toEqual(challenge.map(key).sort());
    expect(watches.every((c) => c.rule === 'vedic.transits.career-watch')).toBe(
      true,
    );
    expect(
      r.doubleTransit
        .filter(active)
        .map((d) => [d.reference, d.house, d.paceSupported]),
    ).toEqual(sample.doubles);
    expect(r.doubleTransit.every((d) => d.tag === 'MODERN')).toBe(true);
    expect(
      challenge.every(
        (c) =>
          !c.reasons.includes('double-transit') && !c.reasons.includes('sav'),
      ),
    ).toBe(true);
    expect(
      support
        .filter((c) => c.reasons.includes('sav'))
        .every((c) => c.tag === 'MODERN'),
    ).toBe(true);
    const secondary = [...all.values()].find(
      (c) =>
        c.rank === 'secondary' &&
        c.moonHouse !== c.house &&
        all.has(c.body + '/moon'),
    )!;
    expect(secondary.stance).toBe(all.get(secondary.body + '/moon')!.stance);
  },
);
it('clips and dates a forward vedha change inside an hour', () => {
  const e = gold.edge,
    r = query(e.start, { windowEndUtc: e.end });
  const spans = r.areas[0].challenge.filter(
    (c) =>
      c.body === e.body &&
      c.reference === 'moon' &&
      c.reasons.includes('vedha'),
  );
  expect(spans).toHaveLength(1);
  expect(
    Number(utcNanoseconds(spans[0].startUtc) - utcNanoseconds(e.at)) / 1e9,
  ).toBeCloseTo(0, 1);
  expect(spans[0].endUtc).toBe(e.end);
});
it.each(Object.entries(gold.phases))(
  'keeps Saturn phase and provenance for Moon house %s',
  (h, at) => {
    const r = query(at, { areas: [] });
    expect(r.areas).toEqual([]);
    expect(r.saturn).toHaveLength(1);
    expect(r.saturn[0]).toMatchObject({
      house: Number(h),
      tag: h === '7' ? 'MODERN/POPULAR' : 'CLASSICAL',
      phase: (
        {
          '12': 'sade-sati-rising',
          '4': 'ardhashtama-shani',
          '7': 'kantaka',
          '8': 'ashtama-shani',
        } as Record<string, string>
      )[h],
      startUtc: at,
      endUtc: r.window.windowEndUtc,
    });
  },
);
it('withholds the secondary frame, BAV and SAV for Dev and keeps stable Moon watches', () => {
  const r = query(gold.samples.blocked.at, {
    birthInstantUtc: '1995-01-05T06:30:00Z',
    latitude: 13.08,
    longitude: 80.27,
    timePrecision: 'unknown',
  });
  expect(r.convention.tier).toBe('C');
  const chips = [...r.areas[0].challenge, ...r.areas[0].support];
  expect(chips.length).toBeGreaterThan(0);
  expect(
    chips.every(
      (c) =>
        c.reference === 'moon' &&
        !c.reasons.some((v) => ['bav', 'sav', 'double-transit'].includes(v)),
    ),
  ).toBe(true);
  expect(
    r.doubleTransit.every(
      (d) => d.reference === 'moon' && d.paceSupported === null,
    ),
  ).toBe(true);
});
it('projects only approved matched area copy and keeps reverse-vedha evidence internal', () => {
  const r = query(gold.samples.paced.at),
    reverse = query(gold.samples.paced.at, { vedha: 'vipareeta-vedha' });
  expect(r.areas[0].watches.every((w) => w.reliefSources === undefined)).toBe(
    true,
  );
  expect(
    reverse.areas[0].watches.some((w) => w.reliefSources !== undefined),
  ).toBe(true);
  const ids = ['vedic.transits.career-watch', 'vedic.transits.double-transit'];
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const view = (approved: string[]) =>
      projectVedicTransitAreas(r, locale, new Set(approved));
    expect(view([])).toEqual([{ area: 'career', user_text: [] }]);
    expect(view(ids)[0].user_text).toHaveLength(2);
    expect(view([ids[0]])[0].user_text).toEqual(
      view(ids)[0].user_text.slice(0, 1),
    );
    expect(projectVedicTransitAreas(reverse, locale, new Set(ids))).toEqual(
      view(ids),
    );
    expect(JSON.stringify(view(ids))).not.toMatch(
      /vedha|bindu|score|vedic\.|reliefSources/i,
    );
  }
});
it('accepts up to 400 elapsed days, validates the area filter and defaults to the catalogue', () => {
  expect(query(gold.samples.paced.at, { areas: undefined }).areas).toHaveLength(
    11,
  );
  expect(
    query('2026-01-01T00:00:00Z', {
      windowEndUtc: '2027-02-05T00:00:00Z',
      areas: [],
    }).window.windowEndUtc,
  ).toBe('2027-02-05T00:00:00Z');
  expect(() =>
    query('2026-01-01T00:00:00Z', {
      windowEndUtc: '2027-02-05T00:00:00.000000001Z',
    }),
  ).toThrow(/400 days/);
  expect(() => query(gold.samples.paced.at, { areas: ['missing'] })).toThrow(
    /area/,
  );
  expect(() =>
    query(gold.samples.paced.at, { windowEndUtc: gold.samples.paced.at }),
  ).toThrow();
});

it.each(['mean', 'true'] as const)(
  'uses the requested %s node in the area house',
  (nodeType) => {
    const r = query(gold.node.at, { nodeType, areas: undefined });
    const houses = r.areas
      .flatMap((a) => [...a.support, ...a.challenge])
      .filter(
        (c) =>
          c.body === 'rahu' &&
          c.reference === 'moon' &&
          c.startUtc === gold.node.at,
      )
      .map((c) => c.house);
    expect([...new Set(houses)]).toEqual([gold.node[nodeType]]);
  },
);
