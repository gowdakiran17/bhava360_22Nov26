import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectMuhurta,
  type MuhurtaInput,
} from '../../packages/engine-vedic/src';
import {
  resolveElection,
  personalElection,
} from '../../packages/engine-vedic/src/muhurta';
import {
  julian,
  combustion,
} from '../../packages/engine-vedic/src/muhurta-partition';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import ref from './muhurta.json';
const city = {
  city: 'Bengaluru',
  timeZone: 'Asia/Kolkata',
  latitude: 12.97,
  longitude: 77.59,
};
let engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  engine = createVedicEngine(await createSwissEphemeris());
});
function query(i: number): MuhurtaInput {
  const d = ref.days[i];
  return {
    ...city,
    ...d,
    participants: d.ids.map((id) => ({
      ...ref.people.find((p) => p.chartId === id)!,
      timePrecision: 'known',
    })),
    starVedha: [{ startUtc: d.startUtc, endUtc: d.endUtc, obstructed: false }],
  };
}
const kb = loadCatalogue();
for (const [i, d] of ref.days.entries())
  it(
    d.activity +
      ' matches Swiss samples, UTC partition and local solar exclusions',
    () => {
      const { windows, ranked } = engine.computeMuhurta(query(i)).admin;
      const bounds = windows.map((w) => julian(w.startUtc));
      for (const instant of [d.rise, d.set, ...d.rahu])
        expect(
          Math.min(...bounds.map((t) => Math.abs(t - julian(instant)))) * 86400,
        ).toBeLessThan(1);
      for (const [j, w] of windows.entries()) {
        if (j) expect(w.startUtc).toBe(windows[j - 1].endUtc);
        expect(julian(w.endUtc)).toBeGreaterThan(julian(w.startUtc));
        expect(w.convention.region).toMatchObject({
          kharmas: true,
          asta: true,
          adhika: true,
          chaturmas: false,
          holashtak: false,
        });
        if (
          julian(w.startUtc) >= julian(d.rahu[0]) + 1 / 86400 &&
          julian(w.endUtc) <= julian(d.rahu[1]) - 1 / 86400
        )
          expect(w.status).toBe('excluded');
      }
      for (const p of d.probes) {
        const t = julian(p.at),
          w = windows.find(
            (w) => julian(w.startUtc) <= t && t < julian(w.endUtc),
          )!;
        if (!('evidence' in w)) throw new Error('Missing election evidence');
        const e = w.evidence;
        expect(e.values.tithi).toBe(p.tithi);
        expect(e.quarter).toBe(p.quarter);
        expect(e.remainder).toBe(p.remainder);
        expect(e.values.nakshatra).toBe(
          kb.nakshatras[p.star].id.split('.').pop(),
        );
        expect(e.values.yoga).toBe(kb.tables.yoga[p.yoga - 1]);
        expect(e.values.karana).toBe(
          kb.tables.karana.fixed[p.karana] ??
            kb.tables.karana.movable[(p.karana - 1) % 7],
        );
        expect(e.values.lagna).toBe(
          kb.resources['vedic/signs/catalog.yaml'].signs[p.lagna].id,
        );
        expect(
          e.people.map(({ chartId, tara, chandra }) => ({
            chartId,
            tara,
            chandra,
          })),
        ).toEqual(p.people);
      }
      const rank = ['Supportive', 'Steady', 'Take care'];
      expect(ranked.every((w) => w.status === 'eligible')).toBe(true);
      expect(ranked).toEqual(
        [...ranked].sort(
          (a, b) =>
            rank.indexOf(a.tone!) - rank.indexOf(b.tone!) ||
            julian(a.startUtc) - julian(b.startUtc) ||
            julian(a.endUtc) - julian(b.endUtc),
        ),
      );
      expect(new Set(ranked.map((w) => w.startUtc)).size).toBe(ranked.length);
    },
  );
it('applies personal relief only to its owner and keeps correlated evidence from satisfying the minimum', () => {
  const policy = kb.resources['vedic/muhurta/ranking-policy.yaml'];
  const birth = { chartId: 'Asha', star: 0, sign: 0, birthDate: '1999-01-20' };
  expect(personalElection(1, 7, birth, ['chandra'], policy)).toMatchObject({
    chandraDirection: 'neutral',
    reliefs: ['chandra'],
  });
  expect(
    personalElection(
      1,
      7,
      { ...birth, chartId: 'Ravi', star: 1 },
      ['chandra'],
      policy,
    ),
  ).toMatchObject({ chandraDirection: 'avoid', reliefs: [] });
  expect(
    personalElection(0, 0, birth, ['janma-star'], policy).taraDirection,
  ).toBe('neutral');
  expect(
    personalElection(9, 0, birth, ['janma-star'], policy).taraDirection,
  ).toBe('avoid');
  expect(
    resolveElection({
      limbs: ['support'],
      lagna: ['support'],
      panchaka: ['support'],
    }),
  ).toBeNull();
  for (const [v, tone] of [
    ['neutral', 'Steady'],
    ['support', 'Supportive'],
    ['avoid', 'Take care'],
  ] as const)
    expect(
      resolveElection({ limbs: [v], lagna: ['neutral'], tara: ['neutral'] }),
    ).toBe(tone);
  expect(
    resolveElection({
      limbs: ['support'],
      lagna: ['avoid'],
      tara: ['neutral'],
    }),
  ).toBe('Steady');
});
it('withholds Dev unknown and duplicate marriage charts', () => {
  const input = query(0);
  for (const participants of [
    [input.participants[0], input.participants[0]],
    [
      input.participants[0],
      { ...ref.people[4], timePrecision: 'unknown' as const },
    ],
  ]) {
    const r = engine.computeMuhurta({ ...input, participants });
    expect(r.admin.ranked).toEqual([]);
    expect(r.admin.windows[0]).toMatchObject({ status: 'limited', tone: null });
  }
});
it('checks motion-dependent combustion and an actual regional toggle', () => {
  expect(combustion(11, 1, 11, 11)).toBe(true);
  expect(combustion(9, 0, 10, 8)).toBeNull();
  expect(combustion(9, -1, 10, 8)).toBe(false);
  const input = {
    ...query(0),
    startUtc: '2032-03-18T03:00:00Z',
    endUtc: '2032-03-18T05:00:00Z',
  };
  const runs = [true, false].map(
    (kharmas) =>
      engine.computeMuhurta({ ...input, region: { kharmas } }).admin.windows,
  );
  for (const [i, windows] of runs.entries())
    for (const w of windows)
      if ('evidence' in w)
        expect(w.evidence.blocked.includes('kharmas')).toBe(i === 0);
});
it('projects only authorized localized text and offset-bearing local schedule endpoints', () => {
  const input = query(2),
    r = engine.computeMuhurta(input);
  expect(r.admin.ranked.length).toBeGreaterThan(0);
  const approved = new Set([
    'vedic.muhurta.travel',
    ...['supportive', 'steady', 'take-care'].map(
      (s) => 'vedic.muhurta.window-' + s,
    ),
  ]);
  expect(projectMuhurta(r, new Set(), 'en')).toEqual([]);
  for (const lang of ['en', 'kn', 'hi'] as const) {
    const rows = projectMuhurta(r, approved, lang);
    expect(rows.length).toBe(r.admin.ranked.length);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual([
        'endLocal',
        'localized_tone',
        'startLocal',
        'user_text',
      ]);
      expect(row.user_text).not.toMatch(/[\p{N}%]/u);
      expect(row.startLocal).toMatch(/\+05:30$/);
    }
  }
  expect(
    projectMuhurta(
      engine.computeMuhurta({ ...input, useAbhijit: true }),
      approved,
      'en',
    ),
  ).toEqual([]);
});

it('partitions at the independently solved Venus threshold; disabling Asta removes its exclusion', () => {
  const input = {
    ...query(1),
    startUtc: ref.venus.startUtc,
    endUtc: ref.venus.endUtc,
  };
  for (const asta of [true, false]) {
    const windows = engine.computeMuhurta({ ...input, region: { asta } }).admin
      .windows;
    if (asta)
      expect(
        Math.min(
          ...windows.map((w) =>
            Math.abs(julian(w.startUtc) - julian(ref.venus.at)),
          ),
        ) * 86400,
      ).toBeLessThan(0.1);
    for (const w of windows) {
      if (!('evidence' in w)) throw new Error('Expected partition evidence');
      const mid = (julian(w.startUtc) + julian(w.endUtc)) / 2;
      expect(w.evidence.blocked.includes('venus-combust')).toBe(
        asta && mid > julian(ref.venus.at) === ref.venus.incoming,
      );
    }
  }
});
it('uses the local birth date for naming relief, and Taurus D9 for movable entry Lagna relief', () => {
  const input = {
    ...query(1),
    activity: 'naming',
    startUtc: '2002-01-01T01:00:00Z',
    endUtc: '2002-01-01T13:00:00Z',
  };
  const windows = engine.computeMuhurta(input).admin.windows;
  expect(
    windows.every(
      (w) =>
        'evidence' in w &&
        w.evidence.reliefs.includes('naming-tuesday') &&
        w.evidence.directions.vara === 'neutral',
    ),
  ).toBe(true);
  const entry = engine.computeMuhurta({
    ...query(1),
    activity: 'griha-pravesh',
  }).admin.windows;
  expect(
    entry.some(
      (w) =>
        'evidence' in w &&
        w.activity === 'griha-pravesha' &&
        w.evidence.reliefs.includes('entry-navamsa') &&
        w.evidence.directions.lagna === 'neutral',
    ),
  ).toBe(true);
});
it('preserves the full multi-day range across a DST change and keeps gandanta outside the rankings', () => {
  const input = {
    ...query(2),
    city: 'Los Angeles',
    timeZone: 'America/Los_Angeles',
    latitude: 34.05,
    longitude: -118.24,
    startUtc: '2032-03-13T08:00:00Z',
    endUtc: '2032-03-15T07:00:00Z',
  };
  const { windows, ranked } = engine.computeMuhurta(input).admin;
  expect(julian(windows[0].startUtc)).toBe(julian(input.startUtc));
  expect(julian(windows.at(-1)!.endUtc)).toBe(julian(input.endUtc));
  expect(
    windows.some(
      (w) => 'evidence' in w && w.evidence.unknown.includes('gandanta'),
    ),
  ).toBe(true);
  expect(
    ranked.every(
      (w) => !w.evidence.unknown.length && !w.evidence.blocked.length,
    ),
  ).toBe(true);
});

it('excludes Wednesday Abhijit and keeps Durmuhurta in Asha’s December 9 overlay', () => {
  const { windows } = engine.computeMuhurta({
    ...query(2),
    startUtc: '2026-12-09T01:00:00Z',
    endUtc: '2026-12-09T12:30:00Z',
    useAbhijit: true,
    starVedha: [],
    participants: [{ ...ref.people[0], timePrecision: 'known' }],
  }).admin;
  expect(windows.length).toBeGreaterThan(0);
  for (const window of windows) expect(window).toMatchObject({ evidence: { abhijitDay: false } });
  const midday = Date.parse('2026-12-09T06:30:00Z');
  const noonWindow = windows.find(window => Date.parse(window.startUtc) <= midday && midday < Date.parse(window.endUtc));
  expect(noonWindow).toMatchObject({ evidence: { blocked: expect.arrayContaining(['durmuhurta']) } });
});
