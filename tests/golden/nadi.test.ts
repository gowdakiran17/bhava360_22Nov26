import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectNadiPreview,
  nadiModule,
} from '../../packages/engine-vedic/src';
import { nadiStar } from '../../packages/engine-vedic/src/nadi';
import { loadCatalogue } from '../../packages/engine-vedic/src/catalogue';
import type { EphemerisPort } from '../../packages/core/src';
import ref from './nadi.json';

let port: EphemerisPort, engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicEngine(port, {
    audience: 'admin',
    flags: { 'engine.nadi': true },
  });
});
const queries = [
  { antar: 'mars', eventHouses: [1] },
  { antar: 'sun', eventHouses: [9] },
  { antar: 'ketu', eventHouses: [2] },
  { antar: 'sun', eventHouses: [1] },
  { antar: 'moon', eventHouses: [6] },
] as const;
for (const [i, f] of ref.fixtures.entries()) {
  it(
    f.name +
      ' matches independent KP stars, subdivisions, Sripati occupancy and agency',
    () => {
      const result = engine.computeNadi({
        ...f,
        timePrecision: 'known',
        period: queries[i],
      })!;
      expect(result.convention).toMatchObject({
        profile: 'kp-chalita',
        siderealMode: 5,
        node: 'true',
        yearDays: 365.25,
        houses: 'bhava-chalita-sripati',
      });
      const { rows, notes, chartPower, gate } = result.admin;
      expect(notes.map((n) => n.id)).toEqual(
        Array.from({ length: 9 }, (_, j) => 'CN-A0' + (j + 1)),
      );
      expect(Object.keys(rows).sort()).toEqual(Object.keys(f.rows).sort());
      for (const [g, expected] of Object.entries(f.rows)) {
        const row = rows[g as keyof typeof rows];
        const { agency, ...fields } = expected as typeof expected & {
          agency?: {
            dispositor: string;
            conjoined: string[];
            aspectedBy: string[];
          };
        };
        expect(row).toMatchObject({
          ...fields,
          convention: result.convention,
          verification: 'unverified',
        });
        if (agency)
          expect({
            ...row.agency,
            conjoined: [...row.agency!.conjoined].sort(),
            aspectedBy: [...row.agency!.aspectedBy].sort(),
          }).toEqual(agency);
      }
      const entries = Object.entries(f.rows);
      const untenanted = entries
        .filter(([g]) => entries.every(([, r]) => r.starLord !== g))
        .map(([g]) => g);
      const self = entries.filter(([g, r]) => g === r.starLord).map(([g]) => g);
      expect([...chartPower!.untenanted].sort()).toEqual(untenanted.sort());
      expect([...chartPower!.selfStar].sort()).toEqual(self.sort());
      expect([...chartPower!.powerPlanets].sort()).toEqual(
        [...new Set([...untenanted, ...self])].sort(),
      );
      const nl = new Set(entries.flatMap(([, r]) => r.nl));
      expect(chartPower!.powerHouses).toEqual(
        [...new Set(entries.flatMap(([, r]) => r.pl))]
          .filter((h) => !nl.has(h))
          .sort((a, b) => a - b),
      );
      if (i < 4) expect(gate!.fruitGate).toBe([false, true, true, false][i]);
      if (i === 1) expect(gate!.weights).toEqual({ sl: 0.5, nl: 0.3, pl: 0.2 });
      if (i === 2) {
        expect(gate!.weights).toEqual({ nl: 0.6, pl: 0.4 });
        expect(gate!.tieBreak).toBe(1);
        expect(gate!.outcomeLine).toEqual(rows.ketu.nl);
      }
      expect(result.admin).toMatchObject({
        transit: 'withheld',
        timing: 'withheld',
        promise: 'unavailable',
      });
      for (const locale of ['en', 'kn', 'hi'] as const)
        expect(projectNadiPreview(result, locale)).toEqual({
          text: expect.any(String),
        });
    },
  );
}
it('requires an explicit server-side admin context and enabled engine.nadi flag', () => {
  const input = { ...ref.fixtures[0], timePrecision: 'known' as const };
  expect(nadiModule).toMatchObject({
    enabledByDefault: false,
    visibility: 'admin-only',
    featureFlag: 'engine.nadi',
  });
  expect(createVedicEngine(port).computeNadi(input)).toBeNull();
  expect(
    createVedicEngine(port, { audience: 'admin', flags: {} }).computeNadi(
      input,
    ),
  ).toBeNull();
  expect(
    createVedicEngine(port, {
      audience: 'consumer',
      flags: { 'engine.nadi': true },
    }).computeNadi(input),
  ).toBeNull();
  expect(projectNadiPreview(null, 'en')).toBeNull();
});
it('uses half-open star and sub boundaries and restores the shared Lahiri frame', () => {
  const { periods } = loadCatalogue();
  expect(nadiStar(2800 / 3600 - 1e-9, periods).subLord).toBe('ketu');
  expect(nadiStar(2800 / 3600, periods).subLord).toBe('venus');
  expect(nadiStar(48000 / 3600, periods)).toMatchObject({
    star: 2,
    starLord: 'venus',
    subLord: 'venus',
  });
  const lahiri = port.longitude(2451545, 'moon', 'lahiri');
  expect(
    port.longitude(2451545, 'moon', 'krishnamurti').longitude,
  ).not.toBeCloseTo(lahiri.longitude, 2);
  expect(port.longitude(2451545, 'moon', 'lahiri')).toEqual(lahiri);
});
it('withholds house lines and the gate for Dev without a birth time', () => {
  const result = engine.computeNadi({
    ...ref.fixtures[4],
    timePrecision: 'unknown',
    period: queries[4],
  })!;
  expect(result.admin.rows.moon.starLord).toBeNull();
  expect(result.admin.rows.mercury).toMatchObject({
    starLord: 'sun',
    subLord: null,
  });
  expect(
    Object.values(result.admin.rows).every(
      (r) =>
        r.house === null && r.pl === null && r.nl === null && r.sl === null,
    ),
  ).toBe(true);
  expect(result.admin.gate).toBeNull();
  expect(projectNadiPreview(result, 'en')?.text).toBe(
    'With a birth time, you may be able to explore this theme.',
  );
});
