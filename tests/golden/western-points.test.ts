import { beforeAll, expect, it } from 'vitest';
import { birthEpoch } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createWesternEngine,
  projectWesternPoints,
} from '../../packages/engine-western/src';
import { signs, wrap } from '../../packages/engine-western/src/method';
import natal from './western.json';
import expected from './western-points.json';

let port: Awaited<ReturnType<typeof createSwissEphemeris>>;
beforeAll(async () => {
  port = await createSwissEphemeris();
});
const input = { ...natal.charts[0], timePrecision: 'exact' as const };
const delta = (x: number, y: number) => Math.abs(wrap(x - y + 180) - 180);
it.each(expected.charts)(
  'matches independent mean nodes and geometric $sect Fortune for $name',
  (row) => {
    const fixture = natal.charts.find((f) => f.name === row.name)!;
    const { points, convention, aspects } = createWesternEngine(
      port,
    ).computeFacts({ ...fixture, timePrecision: 'exact' }).admin;
    for (const [node, lon, house] of [
      [points.northNode, row.north, row.houses[0]],
      [points.southNode, row.south, row.houses[1]],
    ] as const) {
      expect(node.longitude).not.toBeNull();
      expect(delta(node.longitude!, lon)).toBeLessThan(0.002);
      expect(node.speed).toBeCloseTo(row.speed, 5);
      expect(node.retrograde).toBe(true);
      expect(node.sign).toBe(signs[Math.floor(lon / 30)]);
      expect(node.house).toBe(house);
    }
    expect(
      delta(points.southNode.longitude!, points.northNode.longitude! + 180),
    ).toBeLessThan(1e-9);
    expect(points.fortune.status).toBe('computed');
    if (points.fortune.status === 'computed') {
      expect(points.fortune.sect).toBe(row.sect);
      expect(points.fortune.longitude).not.toBeNull();
      expect(delta(points.fortune.longitude!, row.fortune)).toBeLessThan(0.002);
    }
    expect(points.chiron).toMatchObject({
      status: 'unknown',
      reason: 'ephemeris-data-unavailable',
    });
    if (row.name === 'Polar scenario')
      expect(convention.houses.effective_system).toBe('whole-sign');
    expect(aspects.flatMap((a) => [a.a, a.b])).not.toEqual(
      expect.arrayContaining(['northNode']),
    );
  },
);
it('withholds Fortune across a horizon crossing and uses observer elevation and geometric zero', () => {
  const jd = birthEpoch(input.birthInstantUtc, input.timeZone, 'known').jdUt;
  let crossing = true;
  const engine = createWesternEngine({
    ...port,
    solarGeometry(t, _lat, _lon, elev, frame) {
      expect(elev).toBe(75);
      expect(frame).toBe('tropical');
      return { mc: 0, apparentHour: 0, altitude: crossing ? t - jd : 0 };
    },
  });
  expect(
    engine.computeFacts({ ...input, elevationM: 75 }).admin.points.fortune
      .status,
  ).toBe('unknown');
  crossing = false;
  expect(
    engine.computeFacts({ ...input, elevationM: 75 }).admin.points.fortune,
  ).toMatchObject({ status: 'computed', sect: 'day' });
});
it('withholds Fortune without solar geometry or a reliable ascendant; retains stable node facts for Dev', () => {
  const { solarGeometry: _, ...withoutSun } = port;
  expect(
    createWesternEngine(withoutSun).computeFacts(input).admin.points.fortune
      .status,
  ).toBe('unknown');
  const dev = natal.charts.find((f) => f.name === 'Dev')!;
  const { points } = createWesternEngine(port).computeFacts({
    ...dev,
    timePrecision: 'unknown',
  }).admin;
  expect(points.fortune.status).toBe('unknown');
  expect(points.northNode).toMatchObject({
    longitude: null,
    house: null,
    retrograde: true,
  });
  expect(points.northNode.sign).toBeTruthy();
});
it.each(['en', 'kn', 'hi'] as const)(
  'requires computed points, R3 and approval for %s copy',
  (locale) => {
    const approved = new Set(['western.r3-readings.chiron']);
    const available = createWesternEngine({
      ...port,
      chiron: () => ({ longitude: 15, speed: -0.1, flag: 'SEFLG_SWIEPH' }),
    }).computeFacts(input);
    expect(available.admin.points.chiron).toMatchObject({
      longitude: 15,
      retrograde: true,
      sign: signs[0],
      convention: { ephemerisFlag: 'SEFLG_SWIEPH' },
    });
    expect(projectWesternPoints(available, locale, approved)).toEqual({
      user_text: [],
    });
    expect(
      projectWesternPoints(available, locale, new Set(), { r3Enabled: true }),
    ).toEqual({ user_text: [] });
    expect(
      projectWesternPoints(
        createWesternEngine(port).computeFacts(input),
        locale,
        approved,
        { r3Enabled: true },
      ),
    ).toEqual({ user_text: [] });
    expect(
      projectWesternPoints(available, locale, approved, { r3Enabled: true }),
    ).toEqual({ user_text: [expect.any(String)] });
  },
);
