import { beforeAll, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { birthEpoch, type EphemerisPort } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicEngine,
  createVedicDoshaEngine,
  projectVedicDoshas,
  type VedicInput,
} from '../../packages/engine-vedic/src';
import reference from './vedic-doshas.json';
import strength from './strength_yogas.json';

let swiss: EphemerisPort, engine: ReturnType<typeof createVedicDoshaEngine>;
const input: VedicInput = {
  birthInstantUtc: reference.cases[0].utc,
  latitude: reference.latitude,
  longitude: reference.longitude,
  timeZone: 'Asia/Kolkata',
  timePrecision: 'known',
};
beforeAll(async () => {
  swiss = await createSwissEphemeris();
  engine = createVedicDoshaEngine(swiss);
});
it.each(reference.cases)(
  'matches independent paired and semicircle witnesses at $utc',
  (row) => {
    const result = engine.computeFacts({ ...input, birthInstantUtc: row.utc });
    expect(engine.id).toBe('vedic-doshas');
    expect(Object.keys(result.records)).toHaveLength(5);
    for (const slug of [
      'grahan',
      'pitru',
      'shrapit',
      'guru-chandal',
    ] as const) {
      const pairs = row.bound[slug];
      expect(result.records[slug]).toMatchObject({
        formed: !!pairs.length,
        survives: !!pairs.length,
        confidence: 'disputed',
        effects: pairs.some((p) => p.close) ? ['stronger'] : [],
        bound: pairs.map((p) => ({
          body: p.body,
          node: p.node,
          'dosha.node.contact_within_one_degree': p.close,
        })),
      });
      expect(result.records[slug].bound).toHaveLength(pairs.length);
    }
    expect(result.records['nodal-axis']).toMatchObject({
      formed: row.confined,
      visibility: 'detail-only',
      effects: row.interior ? ['stronger'] : [],
    });
  },
);
function synthetic(values: Record<string, number>, rising = 135) {
  return {
    ...swiss,
    ascendant: () => rising,
    longitude: (_at: number, body: string) => ({
      flag: 'SEFLG_MOSEPH' as const,
      longitude: values[body] ?? 60,
      speed: 0,
    }),
  };
}
it('includes both forward endpoints, keeps strict interior separate and binds proximity to each witness', () => {
  const port = synthetic({
    meanNode: 15,
    trueNode: 45,
    sun: 195,
    moon: 16,
    jupiter: 15,
    saturn: 16.01,
  });
  const compute = createVedicDoshaEngine(port).computeFacts;
  const { facts, records } = compute(input);
  expect(facts['dosha.axis.confined']).toBe(true);
  expect(facts['dosha.axis.strict_interior']).toBe(false);
  expect(records.grahan.bound.map((p) => [p.body, p.node])).toEqual([
    ['sun', 'ketu'],
    ['moon', 'rahu'],
  ]);
  expect(records.grahan.bound[1]['dosha.node.contact_within_one_degree']).toBe(
    true,
  );
  expect(records.shrapit.bound[0]['dosha.node.contact_within_one_degree']).toBe(
    false,
  );
  const alt = compute({ ...input, nodeType: 'true' });
  expect(alt.convention.nodeType).toBe('true');
  expect(alt.records.grahan.formed).toBe(false);
  expect(alt.records['nodal-axis'].formed).toBe(false);
  expect(
    createVedicDoshaEngine(synthetic({ meanNode: 345, sun: 5 })).computeFacts(
      input,
    ).facts['dosha.axis.strict_interior'],
  ).toBe(true);
});
it('withholds Dev’s unknown Moon and Lagna and propagates approximate sign changes by dependency', () => {
  const dev = createVedicDoshaEngine({
    ...swiss,
    ascendant: () => {
      throw new Error('Unknown time cannot supply a Lagna');
    },
    longitude: (t, body, frame) => {
      if (body === 'moon')
        throw new Error('Unknown time cannot supply a natal Moon');
      return swiss.longitude(t, body, frame);
    },
  }).computeFacts({
    ...input,
    birthInstantUtc: '1995-01-05T06:30:00Z',
    latitude: 13.08,
    longitude: 80.27,
    timePrecision: 'unknown',
  });
  expect(dev.facts['dosha.node.shares_moon']).toBeNull();
  expect(dev.records.grahan.formed).toBeNull();
  expect(dev.records.pitru.formed).toBeNull();
  const jd = birthEpoch(input.birthInstantUtc, input.timeZone, 'known').jdUt;
  for (const moving of ['sun', 'moon', 'lagna']) {
    const port = synthetic({ meanNode: 1, sun: 95, moon: 98, saturn: 2 });
    const crossing = (at: number) => 30 + (at - jd) * 10;
    const compute = createVedicDoshaEngine({
      ...port,
      ascendant: (t) => (moving === 'lagna' ? crossing(t) : 135),
      longitude: (t, g) =>
        g === moving
          ? { ...port.longitude(t, g), longitude: crossing(t) }
          : port.longitude(t, g),
    }).computeFacts;
    const result = compute({ ...input, timePrecision: 'approximate' });
    expect(result.records.pitru.formed).toBeNull();
    if (moving !== 'lagna') expect(result.records.grahan.formed).toBeNull();
    expect(result.records.shrapit.formed).toBe(true);
  }
});
it('projects only approved surviving text and keeps the enclosure behind the detail option', () => {
  const chart = createVedicDoshaEngine(
    synthetic({ meanNode: 15, sun: 15 }),
  ).computeFacts(input);
  const axis = new Set(['vedic.doshas.nodal-axis']);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    expect(projectVedicDoshas(chart, axis, locale)).toBeNull();
    expect(
      projectVedicDoshas(
        chart,
        new Set(['vedic.doshas.shrapit', 'vedic.doshas.mars-partnership']),
        locale,
      ),
    ).toBeNull();
    const detail = projectVedicDoshas(chart, axis, locale, { detail: true })!;
    expect(Object.keys(detail).sort()).toEqual(['localized_tone', 'user_text']);
    expect(detail.localized_tone).toBe(
      { en: 'Take care', kn: 'ಗಮನವಿರಲಿ', hi: 'ध्यान रखें' }[locale],
    );
    expect(detail.user_text).toHaveLength(1);
    const brief = projectVedicDoshas(
      chart,
      new Set([...axis, 'vedic.doshas.grahan']),
      locale,
    )!;
    expect(brief.user_text).toHaveLength(1);
    expect(brief.user_text).not.toEqual(detail.user_text);
    expect(brief.user_text[0]).toMatch(
      { en: /\bcan\b/i, kn: /[\u0c80-\u0cff]/, hi: /[\u0900-\u097f]/ }[locale],
    );
  }
});
it('preserves the serialized computeStrength output from the relocation merge for all five fixtures', () => {
  const strengthEngine = createVedicEngine(swiss);
  const hashes: Record<string, string> = {
    Asha: '666687a53721ec4a95b4a15a913eb5e3ebe27882e7df3d800b9fbc2c7f974814',
    Ravi: 'a6c6fe26371d3975a2b64dc0b13d1205462a851ec99700c1a993db898bb94917',
    Meera: 'b7cf8a954e42bdb165d39f137c8f74e535b754dd774ff12334253e5f7d2e8c02',
    Kabir: 'c9e7c7ed1f8606097ed75d0f4eec7fba04a71680c8a25fb106ef88d96ccd0da4',
    Dev: 'e3c224e6a0ecfc9ea9323e121b2efceee0c9b2e649fdde85119d969613b9b7b7',
  };
  for (const f of strength.fixtures) {
    const bytes = JSON.stringify(
      strengthEngine.computeStrength({ ...f, timePrecision: 'known' }),
    );
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      hashes[f.name],
    );
  }
});
