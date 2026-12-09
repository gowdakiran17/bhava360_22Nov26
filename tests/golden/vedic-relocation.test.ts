import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicRelocationEngine,
  projectVedicRelocation,
  type VedicInput,
} from '../../packages/engine-vedic/src';
import reference from './vedic-relocation.json';

const natal: VedicInput = {
  birthInstantUtc: '1999-01-20T08:30:00Z',
  latitude: 12.97,
  longitude: 77.59,
  timeZone: 'Asia/Kolkata',
  timePrecision: 'known',
};
const destinations = reference.destinations.map(
  ({ id, latitude, longitude }) => ({
    id,
    latitude,
    longitude,
    timeZone: id === 'west' ? 'America/New_York' : 'Asia/Kolkata',
  }),
);
const rules = [
  'vedic.relocation.changed-lagna',
  'vedic.relocation.check-house-relocation-destination',
  'vedic.relocation.check-house-relocation-destination-work',
];
let engine: ReturnType<typeof createVedicRelocationEngine>;
beforeAll(async () => {
  engine = createVedicRelocationEngine(await createSwissEphemeris());
});

it('reproduces Swiss whole-sign angles and nine houses at the same birth instant', () => {
  const result = engine.computeFacts({ natal, destinations, workLinked: true });
  expect(engine.id).toBe('vedic-relocation');
  expect(result.convention).toMatchObject({
    birthInstantUtc: natal.birthInstantUtc,
    ayanamsaId: 'lahiri',
    nodeType: 'mean',
  });
  expect(result.natal.lagna!.degree).toBeCloseTo(
    reference.natal.ascendant % 30,
    3,
  );
  result.destinations.forEach((place, i) => {
    const ref = reference.destinations[i];
    expect(place.lagna!.sign).toBe(Math.floor(ref.ascendant / 30) + 1);
    expect(place.lagna!.degree).toBeCloseTo(ref.ascendant % 30, 3);
    const sign = (angle: number) => Math.floor(angle / 30);
    expect(place['relocation.ascendant_changed']).toBe(
      sign(ref.ascendant) !== sign(reference.natal.ascendant),
    );
    for (const row of place.grahas) {
      expect(row.longitude).toBe(
        result.natal.grahas.find((g) => g.graha === row.graha)!.longitude,
      );
      expect(row.natalHouse).toBe(reference.natal.houses[row.graha]);
      expect(row.destinationHouse).toBe(ref.houses[row.graha]);
      expect(row['checker.city.changed_house']).toBe(
        row.natalHouse !== row.destinationHouse,
      );
    }
    expect(place.travel).toEqual(
      Object.entries(ref.houses)
        .filter(
          ([key, house]) =>
            [3, 9, 12].includes(house) &&
            reference.natal.houses[key as keyof typeof ref.houses] !== house,
        )
        .map(([graha, house]) => ({
          graha,
          'checker.relocation.travel_house': house,
        })),
    );
    expect(place['checker.house-relocation.destination-work']).toBe(
      Object.entries(ref.houses).some(([graha, house]) =>
        house === 10 && reference.natal.houses[graha as keyof typeof ref.houses] !== 10,
      ),
    );
  });
});

it('withholds uncertain comparisons for Dev and approximate angles straddling the sign edge on either side', () => {
  for (const birth of [
    {
      ...natal,
      birthInstantUtc: '1995-01-05T06:30:00Z',
      latitude: 13.08,
      longitude: 80.27,
      timePrecision: 'unknown' as const,
    },
    { ...natal, timePrecision: 'approximate' as const },
    {
      ...natal,
      longitude: destinations[2].longitude,
      timePrecision: 'approximate' as const,
    },
  ]) {
    const place =
      birth.timePrecision === 'approximate' &&
      birth.longitude === natal.longitude
        ? destinations[2]
        : destinations[1];
    const result = engine.computeFacts({
      natal: birth,
      destinations: [place],
      workLinked: true,
    });
    const entry = result.destinations[0];
    expect(entry).toMatchObject({
      lagna: null,
      withheld: 'birth-time-unstable',
      travel: [],
      'checker.house-relocation.destination-work': null,
      'relocation.ascendant_changed': null,
    });
    expect(
      entry.grahas.every(
        (row) =>
          row.natalHouse === null &&
          row.destinationHouse === null &&
          row.changed === null,
      ),
    ).toBe(true);
    expect(entry.grahas.map((row) => row.longitude)).toEqual(
      result.natal.grahas.map((row) => row.longitude),
    );
    expect(projectVedicRelocation(result, new Set(rules), 'en')).toEqual([]);
  }
});

it('projects only approved matching text in each supported language', () => {
  const place = destinations[1];
  const off = engine.computeFacts({ natal, destinations: [place] });
  const on = engine.computeFacts({
    natal,
    destinations: [place],
    workLinked: true,
  });
  expect(off.destinations[0]['checker.house-relocation.destination-work']).toBe(
    false,
  );
  const approved = new Set([...rules, 'vedic.muhurta.window-supportive']);
  expect(projectVedicRelocation(on, new Set(), 'en')).toEqual([]);
  expect(projectVedicRelocation(off, new Set([rules[2]]), 'en')).toEqual([]);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const texts = projectVedicRelocation(on, approved, locale);
    expect(texts).toHaveLength(3);
    for (const item of texts) {
      expect(Object.keys(item)).toEqual(['text']);
      expect(item.text).toMatch(
        { en: /\bcan\b/i, kn: /[\u0c80-\u0cff]/, hi: /[\u0900-\u097f]/ }[
          locale
        ],
      );
    }
    expect(projectVedicRelocation(off, approved, locale)).toEqual(
      texts.slice(0, 2),
    );
  }
  const same = engine.computeFacts({
    natal,
    destinations: [destinations[0]],
    workLinked: true,
  });
  expect(projectVedicRelocation(same, approved, 'en')).toEqual([]);
});

it('rejects empty and oversized comparisons, poles and invalid coordinates', () => {
  for (const places of [
    [],
    [...destinations, destinations[0]],
    ...[
      { latitude: 90 },
      { latitude: -90 },
      { latitude: NaN },
      { longitude: 181 },
      { longitude: Infinity },
    ].map((coords) => [{ ...destinations[0], ...coords }]),
  ]) {
    expect(() => engine.computeFacts({ natal, destinations: places })).toThrow(
      RangeError,
    );
  }
});
