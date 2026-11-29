import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import { birthEpoch, type EphemerisPort } from '../../packages/core/src';
import {
  createVedicEngine,
  projectKp,
  projectPrashna,
} from '../../packages/engine-vedic/src';
import {
  byBody,
  grahas,
  judge,
  kpMethod,
  occupied,
  testimony,
  validCusps,
  wrap,
} from '../../packages/engine-vedic/src/kp-method';
import ref from './kp.json';
const k = kpMethod(),
  base = { ...ref.charts[0], timeZone: 'Asia/Kolkata' };
const jd = birthEpoch(base.instantUtc, base.timeZone, 'known').jdUt;
const delta = (a: number, b: number) => Math.abs(wrap(a - b + 180) - 180);
let port: EphemerisPort, engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicEngine(port);
});
it('reconstructs 249 half-open rows and resolves both sides of every unsplit child boundary', () => {
  expect(k.rows).toEqual(ref.rows);
  for (const r of ref.rows) {
    const x = r.start_arcsec / 3600;
    expect(k.lookup(x).number).toBe(r.number);
    expect(k.lookup(x + 1e-6).number).toBe(r.number);
    expect(k.lookup(x - 1e-6).number).toBe(r.number === 1 ? 249 : r.number - 1);
  }
  for (const [edge, left, right] of ref.fine) {
    expect(k.lookup(Number(edge) - 1e-6).subSubLord).toBe(left);
    expect(k.lookup(Number(edge) + 1e-6).subSubLord).toBe(right);
  }
  expect(k.lookup(360)).toEqual(k.lookup(0));
});
it('matches Swiss houses_ex and actual grahas at ordinary, high and unsolved latitudes; preserves Lahiri', () => {
  const before = port.longitude(jd, 'moon', 'lahiri');
  for (const chart of ref.charts) {
    const result = engine.computeKp({
      ...chart,
      timeZone: base.timeZone,
    }).admin;
    for (const g of grahas)
      expect(
        delta(result.planets[g].longitude, chart.positions[g]),
      ).toBeLessThan(1e-6);
    if (chart.cusps) {
      expect(result.cusps).toHaveLength(12);
      for (let i = 0; i < 12; i++)
        expect(delta(result.cusps![i].longitude, chart.cusps[i])).toBeLessThan(
          1e-6,
        );
    } else {
      expect(result.cusps).toBeNull();
      expect(result.significators).toBeNull();
      expect(result.judgments.every((x) => x.outcome === 'unknown')).toBe(true);
      expect(result.planets.moon.subLord).toBeTruthy();
    }
  }
  expect(port.longitude(jd, 'moon', 'lahiri')).toEqual(before);
});
it('round-trips every numbered ascendant and all twelve cusps against the independent ARMC bisection', () => {
  for (const r of ref.rows) {
    const h = port.kpPlacidus(
      jd,
      base.latitude,
      base.longitude,
      r.start_arcsec / 3600,
    )!;
    expect(h.cusps[0]).toBe(r.start_arcsec / 3600);
    expect(validCusps(h.cusps)).toBe(true);
    for (let i = 0; i < 12; i++)
      expect(delta(h.cusps[i], ref.numbered[r.number - 1][i])).toBeLessThan(
        1e-6,
      );
  }
  const actual = engine.computeKp(base).admin;
  for (const number of [1, 127, 249]) {
    const h = engine.computeKp({ ...base, number }).admin;
    expect(h.cusps![0].number).toBe(number);
    expect(h.roles).toEqual(actual.roles);
    expect(h.planets).toEqual(actual.planets);
  }
});
it('uses cyclic cusp boundaries, rejects damaged solutions and admits only independently stable planetary facts', () => {
  const c = ref.charts[0].cusps!;
  for (let i = 0; i < 12; i++) {
    expect(occupied(c, c[i])).toBe(i + 1);
    expect(occupied(c, wrap(c[i] - 1e-6))).toBe(((i + 11) % 12) + 1);
  }
  for (const damaged of [
    c.slice(1),
    c.map(() => 0),
    [c[1], c[0], ...c.slice(2)],
  ]) {
    expect(validCusps(damaged)).toBe(false);
    const corrupt = createVedicEngine({
      ...port,
      kpPlacidus: () => ({ cusps: damaged, armc: 0, offset: 0 }),
    });
    expect(corrupt.computeKp(base).admin.cusps).toBeNull();
  }
  const uncertain = engine.computeKp({
    ...base,
    timePrecision: 'unknown',
  }).admin;
  expect(uncertain.cusps).toBeNull();
  expect(uncertain.planets.moon.subLord).toBeNull();
});
it('retains distinct ranked levels, four-step actors, node agents across Aries and distinct ruling roles', () => {
  const placements = byBody((g) =>
    k.lookup(
      {
        rahu: 0,
        ketu: 180,
        sun: 357,
        moon: 3,
        mars: 3.00001,
        venus: 39,
        mercury: 41,
        jupiter: 74,
        saturn: 99,
      }[g],
    ),
  );
  const cusps = Array.from({ length: 12 }, (_, i) => k.lookup(30 * i)),
    links = testimony(placements, cusps);
  expect(links.rahu.levels.planet_owned).toEqual([]);
  const agents = links.rahu.represented.map((x) => x.actor);
  expect(agents).toEqual(
    expect.arrayContaining(['mars', 'ketu', 'sun', 'moon']),
  );
  expect(new Set(agents).size).toBe(agents.length);
  for (const g of grahas) {
    const star = placements[g].starLord,
      sub = placements[g].subLord;
    expect(links[g].steps.map((s) => s.actor)).toEqual([
      g,
      star,
      sub,
      placements[sub].starLord,
    ]);
    expect(links[g].levels.star_occupied).toEqual(
      links[star].levels.planet_occupied,
    );
  }
  const chart = engine.computeKp(base).admin;
  expect(chart.roles.weekday_lord).toBe('mercury'); // Thursday civil morning before Bengaluru sunrise.
  for (const g of grahas)
    expect(chart.repeated.includes(g)).toBe(
      Object.values(chart.roles).filter((x) => x === g).length >= 2,
    );
});
it('keeps the five outcomes distinct and projects only approved localized text', () => {
  const group = k.groups[7];
  expect(
    [[2], [6], [7, 10], [8], null].map((links) => judge(group, links)),
  ).toEqual(['promised', 'denied', 'mixed', 'unrelated', 'unknown']);
  const result = engine.computeKp(base),
    j = result.admin.judgments.find((x) =>
      ['mixed', 'promised', 'denied'].includes(x.outcome),
    )!;
  expect(projectKp(result, j.cusp, 'en', new Set())).toBeNull();
  for (const locale of ['en', 'kn', 'hi'] as const)
    expect(
      projectKp(result, j.cusp, locale, new Set(['kp.judgement.' + j.outcome])),
    ).toEqual({ user_text: expect.any(String) });
});
it('delegates safe Prashna to KP with a distinct numbered frame, preserving referral precedence', () => {
  const question = {
    category: 'marriage' as const,
    place: base,
    accepted: { utc: base.instantUtc },
    horizonDays: 3,
    method: 'kp-number' as const,
    number: 127,
  };
  const r = engine.computePrashna(question);
  if (r.status !== 'kp-number') throw Error(r.status);
  expect(r.result.admin.horaryAvailable).toBe(true);
  expect(r.eventCusp).toBe(7);
  expect(projectPrashna(r, 'en', new Set())).toBeNull();
  for (const number of [0, 250, 1.25, NaN])
    expect(engine.computePrashna({ ...question, number }).status).toBe(
      'invalid-number',
    );
  expect(
    engine.computePrashna({ ...question, intent: 'diagnosis', number: 0 })
      .status,
  ).toBe('referral');
  const polar = engine.computePrashna({
    ...question,
    place: { ...base, latitude: 78 },
  });
  if (polar.status !== 'kp-number') throw Error(polar.status);
  expect(polar.result.admin.horaryAvailable).toBe(false);
});
it('intersects three qualifying dasha actors with ruling testimony and actual KP sub passages', () => {
  const startUtc = base.instantUtc,
    endUtc = '1992-09-12T00:10:00Z';
  const r = engine.computeKp({
    ...base,
    eventCusp: 3,
    horizon: { startUtc, endUtc },
  }).admin;
  expect(
    engine.computeKp({ ...base, eventCusp: 10, horizon: { startUtc, endUtc } })
      .admin.judgments[9],
  ).toMatchObject({ outcome: 'denied', windows: [] });
  const travel = r.judgments[2],
    windows = travel.windows;
  expect(windows.length).toBeGreaterThan(0);
  for (const w of windows) {
    expect(['promised', 'mixed']).toContain(travel.outcome);
    expect(w.lords.length).toBe(3);
    expect(w.rulingMatches.length).toBeGreaterThan(0);
    for (const g of w.lords)
      expect(
        r.significators![g].houses.some((h) => k.groups[3].houses.includes(h)),
      ).toBe(true);
    const a = birthEpoch(w.startUtc, 'UTC', 'known').jdUt,
      b = birthEpoch(w.endUtc, 'UTC', 'known').jdUt;
    expect(a).toBeGreaterThanOrEqual(jd);
    expect(b).toBeLessThanOrEqual(birthEpoch(endUtc, 'UTC', 'known').jdUt);
    expect(b).toBeGreaterThan(a);
    const target =
      w.target === 'event-cusp'
        ? r.cusps![2]
        : k.lookup(r.planets[w.target as keyof typeof r.planets].longitude);
    const deg = port.longitude(
      (a + b) / 2,
      w.body as 'sun' | 'moon' | 'jupiter',
      'krishnamurti',
    ).longitude;
    expect(deg).toBeGreaterThanOrEqual(target.start);
    expect(deg).toBeLessThan(target.end);
  }
});
it('retains independent planetary facts when both houses and actual rising roles are unavailable', () => {
  const polar = createVedicEngine({
    ...port,
    kpPlacidus: () => null,
    ascendant: () => {
      throw new RangeError('Unsolved actual angle');
    },
  });
  const a = polar.computeKp({ ...base, number: 1 }).admin;
  expect(a.roles.ascendant_star_lord).toBeNull();
  expect(a.roles.moon_star_lord).toBe(a.planets.moon.starLord);
  expect(a.horaryAvailable).toBe(false);
  expect(a.judgments.every((x) => x.outcome === 'unknown')).toBe(true);
});
