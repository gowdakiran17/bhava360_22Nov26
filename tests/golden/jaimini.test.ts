import { beforeAll, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  projectJaiminiReference,
} from '../../packages/engine-vedic/src';
import { type EphemerisPort } from '../../packages/core/src';
import {
  rankKarakas,
  fixedKarakas,
} from '../../packages/engine-vedic/src/jaimini';
import { loadJaimini } from '../../packages/engine-vedic/src/jaimini-catalogue';
import ref from './jaimini.json';
let port: EphemerisPort, engine: ReturnType<typeof createVedicEngine>;
beforeAll(async () => {
  port = await createSwissEphemeris();
  engine = createVedicEngine(port);
});
for (const row of ref.rows) {
  const input = { ...row, timePrecision: 'known' as const };
  for (const scheme of ['seven', 'eight'] as const) {
    it(
      row.name + ' ' + scheme + ' roles, D9 reference and twelve padas',
      () => {
        const raw = scheme === 'eight',
          facts = engine.computeJaimini(
            raw
              ? {
                  ...input,
                  karakaScheme: scheme,
                  arudhaVariant: 'raw-no-exception',
                  karakamshaMode: 'd1-projection',
                }
              : input,
          ).admin;
        expect(Object.values(facts.charaKarakas)).toEqual(row.roles[scheme]);
        if (row.karakamsa[scheme] === null) expect(facts.karakamsha).toBeNull();
        else
          expect(facts.karakamsha).toMatchObject({
            sign: row.karakamsa[scheme],
            chart: raw ? 'D1' : 'D9',
          });
        const padas = row.padas[raw ? 1 : 0];
        expect(Object.values(facts.arudhas).slice(0, 12)).toEqual(padas);
        expect(facts.arudhas.AL).toEqual(padas[0]);
        expect(facts.arudhas.UL).toEqual(padas[11]);
        expect(facts.arudhas.secondFromUL).toBe((padas[11].sign % 12) + 1);
        expect(facts.convention).toMatchObject({
          karakaScheme: scheme,
          dualLordProfile: 'bhava360-jaimini-dual-v1',
        });
        expect(facts.dualLords.scorpio).toBe(
          padas.find((p) => p.source === 8)!.lord,
        );
        for (const name of ['scorpio', 'aquarius'] as const) {
          const lord = facts.dualLords[name],
            occupied = facts.signs.find((row) =>
              row.drishti?.occupants.some((g) => g === lord),
            );
          expect(facts.lordArgala[name]).toEqual(occupied?.argala);
        }
        expect(facts.dualLords.aquarius).toBe(
          padas.find((p) => p.source === 11)!.lord,
        );
      },
    );
  }
  it(
    row.name + ' sign contacts, interventions, lagnamsa and fixed roles',
    () => {
      const facts = engine.computeJaimini({
        ...input,
        karakamshaMode: 'lagnamsa',
      }).admin;
      expect(facts.karakamsha?.sign ?? null).toBe(row.lagnamsa);
      expect(facts.sthiraKarakas).toEqual({
        father: row.father,
        mother: row.mother,
        siblings: 'mars',
        'maternal-relations': 'mercury',
        children: 'jupiter',
        spouse: 'venus',
        elders: 'saturn',
      });
      for (const [s, gold] of row.relations.entries()) {
        const { drishti, argala } = facts.signs[s];
        expect(drishti!.targets).toEqual(gold.targets);
        expect([...drishti!.aspectingOccupants].sort()).toEqual(gold.incoming);
        expect(argala!.reverse).toBe(gold.reverse);
        expect(
          [...argala!.primary, ...argala!.secondary].map((p) => [
            [...p.interveners].sort(),
            [...p.blockers].sort(),
            p.outcome,
          ]),
        ).toEqual(gold.pairs);
        expect([...argala!.specialThird.bodies].sort()).toEqual(gold.special);
        expect(argala!.specialThird.present).toBe(gold.special.length >= 3);
      }
    },
  );
}
it('preserves the slots below tied karakas and uses the full Rahu arc at a sign boundary', () => {
  const config = loadJaimini(),
    lon = {
      sun: 29,
      moon: 59,
      mars: 8,
      mercury: 4,
      jupiter: 3,
      venus: 2,
      saturn: 1,
      rahu: 30,
    };
  expect(rankKarakas(lon, config.karakas, 'seven')).toMatchObject({
    AK: null,
    AmK: null,
    BK: 'mars',
    DK: 'saturn',
  });
  expect(
    rankKarakas({ ...lon, moon: 59.00000001 }, config.karakas, 'seven').AK,
  ).toBe('moon');
  expect(rankKarakas(lon, config.karakas, 'eight')).toMatchObject({
    AK: 'rahu',
    AmK: null,
    BK: null,
  });
  expect(
    fixedKarakas(config.sthira, { sun: 10, venus: 10, moon: 5, mars: null }),
  ).toMatchObject({ father: null, mother: null });
});
it('withholds birth-time-dependent facts for Dev unknown', () => {
  const r = engine.computeJaimini({
    ...ref.rows[4],
    timePrecision: 'unknown',
  }).admin;
  expect(Object.values(r.arudhas).every((x) => x === null)).toBe(true);
  expect(r.charaKarakas.AK).toBe('sun');
  expect(r.karakamsha).toMatchObject({ sign: 7, chart: 'D9' });
  expect(
    engine.computeJaimini({
      ...ref.rows[4],
      timePrecision: 'unknown',
      karakamshaMode: 'lagnamsa',
    }).admin.karakamsha,
  ).toBeNull();
  expect(r.sthiraKarakas.father).toBeNull();
}, 30000);
it.each(['Asha', 'Ravi', 'Meera'])(
  'projects only the exported user text for %s in each required language',
  (name) => {
    const load = (path: string) =>
      JSON.parse(readFileSync('kb/dist-json/' + path + '.json', 'utf8'));
    const id =
      load('admin/jaimini').rules['jaimini.karakamsa.atmakaraka'].public_key;
    const key = load('public/jaimini').readings[id].user_text;
    const approved = new Set(['jaimini.karakamsa.atmakaraka']);
    const input = {
      ...ref.rows.find((row) => row.name === name)!,
      timePrecision: 'known' as const,
    };
    const result = engine.computeJaimini(input);
    expect(projectJaiminiReference(result, new Set(), 'hi')).toBeNull();
    expect(
      projectJaiminiReference(
        engine.computeJaimini({ ...input, karakaScheme: 'eight' }),
        approved,
        'en',
      ),
    ).toBeNull();
    for (const locale of ['en', 'kn', 'hi']) {
      const text = load('public/locales/' + locale).messages[key];
      expect(typeof text).toBe('string');
      expect(text.length).toBeGreaterThan(0);
      expect(
        projectJaiminiReference(result, approved, locale as 'en' | 'kn' | 'hi'),
      ).toEqual({ text });
    }
  },
);
it('withholds only affected padas when the Moon changes sign beyond five minutes', () => {
  const input = { ...ref.rows[0], timePrecision: '±15 min' as const };
  const epoch = Date.parse(input.birthInstantUtc) / 86400000 + 2440587.5;
  const shifted = createVedicEngine({
    ...port,
    longitude(t, g, frame) {
      const normal = port.longitude(t, g, frame);
      return g === 'moon'
        ? { ...normal, longitude: 30 + (t - epoch - 10 / 1440) * 12 }
        : normal;
    },
    ascendant: () => 5,
  });
  const facts = shifted.computeJaimini(input).admin;
  expect(facts.arudhas.A4).toBeNull();
  expect(facts.arudhas.A1).not.toBeNull();
});
it('withholds Karakamsha when the ranked AK changes without crossing a D9 boundary', () => {
  const input = { ...ref.rows[0], timePrecision: '±15 min' as const };
  const epoch = Date.parse(input.birthInstantUtc) / 86400000 + 2440587.5;
  const shifted = createVedicEngine({
    ...port,
    longitude(t, g, frame) {
      const normal = port.longitude(t, g, frame);
      if (g === 'sun') return { ...normal, longitude: 29.2 };
      if (g === 'moon')
        return { ...normal, longitude: 59.2 + (t - epoch - 10 / 1440) * 12 };
      return normal;
    },
  });
  const facts = shifted.computeJaimini(input).admin;
  expect(facts.charaKarakas.AK).toBeNull();
  expect(facts.karakamsha).toBeNull();
});

it('withholds Meera’s Taurus reference when the declared window includes the D9 crossing', () => {
  const row = ref.rows.find((r) => r.name === 'Meera')!;
  const known = engine.computeJaimini({ ...row, timePrecision: 'known' }).admin;
  expect(known.charaKarakas.AK).toBe('moon');
  expect(known.karakamsha).toMatchObject({ sign: 2, chart: 'D9' });
  expect(
    engine.computeJaimini({ ...row, timePrecision: '±15 min' }).admin
      .karakamsha,
  ).toBeNull();
});
