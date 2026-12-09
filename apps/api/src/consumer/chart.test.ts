import { expect, it } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { createVedicEngine } from '@bhava360/engine-vedic';
import { glossaryTerm, label } from '@bhava360/interpretation';
import { buildChart, publicDignity } from './chart';

const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: 'Asia/Kolkata',
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', 'Asia/Kolkata'),
  timePrecision: 'known' as const,
};
const ravi = {
  ...asha,
  id: 'ravi',
  name: 'Ravi',
  city: 'Mysuru',
  latitude: 12.2958,
  longitude: 76.6394,
  birthInstantUtc: resolveBirth('1985-08-03', '14:10', 'Asia/Kolkata'),
};
const now = new Date('2026-12-03T04:10:00Z');
const approved = new Set<string>();

const dignityGroups = [
  ['Supportive', 'chartPlanetToneSupportive', ['own-sign', 'exaltation-peak', 'exaltation-sign', 'moolatrikona', 'adhi-mitra', 'mitra']],
  ['Steady', 'chartPlanetToneSteady', ['sama']],
  ['Take care', 'chartPlanetToneTakeCare', ['shatru', 'adhi-shatru', 'debilitation-sign']],
] as const;

it.each(dignityGroups)('maps classical dignity to %s', (tone, key, labels) => {
  for (const label of labels) expect(publicDignity(label)).toEqual({ tone, key });
});

it('projects the engine positions, nakshatra, pada and qualitative strengths for each birth profile', async () => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const results = [];
  for (const profile of [asha, ravi]) {
    const expected = engine.computeFacts(profile);
    const strength = engine.computeStrength({
      ...profile,
      periodInstantUtc: now.toISOString(),
    });
    const { chart } = await buildChart(
      profile,
      'en',
      approved,
      true,
      'test',
      null,
      now,
    );
    expect(chart?.lagna).toMatchObject({
      sign: { number: expected.lagna!.sign },
      house: 1,
      pada: expected.lagna!.pada,
      nakshatra: glossaryTerm(
        expected.lagna!.nakshatra.id.split('.').at(-1)!,
        'en',
      ),
    });
    expect(
      chart?.houses.map(({ number }) => number).sort((a, b) => a - b),
    ).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect(chart?.placements).toHaveLength(9);
    const d9 = expected.vargas.D9.positions;
    expect(chart?.navamsa?.rising?.number ?? null).toBe(d9.lagna?.interpretationSign ?? null);
    expect(chart?.navamsa?.placements).toHaveLength(9);
    for (const placement of chart!.navamsa!.placements) {
      const p = d9[placement.key.toLowerCase() as keyof typeof expected.grahas];
      expect(placement).toMatchObject({ sign: { number: p.sign }, house: p.house });
      expect(Object.keys(placement).sort()).toEqual(['house', 'key', 'name', 'retrograde', 'sign']);
    }
    expect(chart?.periods.filter(p => p.current)).toHaveLength(1);
    expect(chart?.placements.filter(p => p.activeMain)).toHaveLength(1);
    expect(chart?.placements.filter(p => p.activeSub)).toHaveLength(1);
    for (const placement of chart!.placements) {
      const id = placement.key.toLowerCase() as keyof typeof expected.grahas;
      const p = expected.grahas[id];
      const signDegrees = p.longitude % 30;
      expect(placement).toMatchObject({
        degree: { deg: Math.floor(signDegrees), min: Math.floor((signDegrees % 1) * 60) },
        name: label('vedic/planets/catalog.yaml#grahas/' + id, 'en'),
        sign: { number: p.sign },
        house: p.house,
        pada: p.pada,
        retrograde: p.retrograde,
        nakshatra: glossaryTerm(p.nakshatra.id.split('.').at(-1)!, 'en'),
      });
      const classical = strength.admin.dignity[id];
      if (id === 'rahu' || id === 'ketu') {
        expect(placement.dignity).toEqual({ tone: null, key: null });
      } else {
        const group = dignityGroups.find(([, , labels]) =>
          (labels as readonly string[]).some(label => label === classical),
        );
        expect(group).toBeDefined();
        expect(placement.dignity).toEqual({ tone: group![0], key: group![1] });
      }
    }
    expect(chart?.strengths.map(({ house, tone }) => [house, tone])).toEqual(
      [11, 6, 9].map((house) => [house, strength.public.houses?.[house - 1]?.tone]),
    );
    expect(JSON.stringify(chart)).not.toMatch(
      /"(?:admin|longitude|speed|factors|evidence|ruleId|score|total|ayanamsa|children)"|best months/i,
    );
    for (const [, , labels] of dignityGroups) {
      for (const label of labels) expect(JSON.stringify(chart)).not.toContain(JSON.stringify(label));
    }
    results.push(chart!.placements.map((p) => [p.sign.number, p.house]));
  }
  expect(results[1]).not.toEqual(results[0]);
}, 20000);

it('withholds unapproved copy, date pins outside test and Lagna for unknown birth time', async () => {
  const { chart } = await buildChart(
    asha,
    'en',
    approved,
    true,
    'production',
    null,
    now,
  );
  expect(chart?.identity).toEqual({
    rising: null,
    moon: null,
    sun: null,
    aiLine: null,
  });
  expect(chart?.placements.every(({ text }) => text === null)).toBe(true);
  expect(chart?.career.text).toBeNull();
  expect(chart?.navamsa?.text).toBeNull();
  expect(chart?.navamsa).not.toHaveProperty('rising');
  const approvedD9 = await buildChart(asha, 'en', new Set([
    'vedic.vargas.d9-vargottama', 'vedic.vargas.d9-venus-dignity', 'vedic.vargas.d9-d1-seventh-lord-dignity',
  ]), true, 'production', null, now);
  expect(approvedD9.chart?.navamsa?.text).toMatch(/\bmay\b/);
  expect(chart?.strengths.every(({ text }) => text === null)).toBe(true);
  const venus = chart!.placements.find(({ key }) => key === 'Venus')!;
  const allow = new Set(['vedic.planets-in-houses.venus-house-' + venus.house]);
  const permitted = await buildChart(
    asha,
    'en',
    allow,
    true,
    'production',
    null,
    now,
  );
  expect(
    permitted.chart?.placements.find(({ key }) => key === 'Venus')?.text,
  ).toMatch(/\b(?:may|can)\b/i);
  expect(
    permitted.chart?.placements.find(({ key }) => key === 'Sun')?.text,
  ).toBeNull();
  await expect(
    buildChart(asha, 'en', approved, true, 'production', '2026-12-03', now),
  ).rejects.toMatchObject({ status: 400 });
  const unknown = await buildChart(
    {
      ...asha, id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707,
      birthInstantUtc: resolveBirth('1995-01-05', '12:00', asha.timeZone), timePrecision: 'unknown',
    },
    'en',
    approved,
    true,
    'test',
    null,
    now,
  );
  expect(unknown.birthTime).toBeNull();
  expect(unknown.chart?.lagna).toBeNull();
  expect(unknown.chart?.navamsa).not.toHaveProperty('rising');
  expect(unknown.chart?.navamsa?.placements).toHaveLength(9);
  expect(unknown.chart?.navamsa?.placements.every(p => p.house === null)).toBe(true);
  expect(unknown.chart?.navamsa?.text).toBeNull();
  expect(unknown.chart?.houses).toEqual([]);
  expect(unknown.chart?.periods).toEqual([]);
  expect(unknown.chart?.placements).toHaveLength(9);
  for (const p of unknown.chart!.placements) {
    expect(p.house).toBeNull();
    expect(p.nakshatra).toEqual(expect.any(String));
    expect(p.pada).toBeGreaterThanOrEqual(1);
    expect(p.degree.deg).toBeGreaterThanOrEqual(0);
    expect(p.degree.deg).toBeLessThan(30);
    expect(p.degree.min).toBeGreaterThanOrEqual(0);
    expect(p.degree.min).toBeLessThan(60);
    if (p.key === 'Rahu' || p.key === 'Ketu') expect(p.dignity.tone).toBeNull();
    else expect(p.dignity.tone).toMatch(/^(Supportive|Steady|Take care)$/);
  }
});

it.each(['kn', 'hi'] as const)(
  'projects Chart facts and public labels in %s',
  async (locale) => {
    const result = await buildChart(
      asha,
      locale,
      approved,
      true,
      'test',
      null,
      now,
    );
    const script =
      locale === 'kn' ? /\p{Script=Kannada}/u : /\p{Script=Devanagari}/u;
    expect(result.birthDate).toMatch(script);
    expect(result.chart?.lagna?.sign.name).toMatch(script);
    expect(result.chart?.navamsa?.placements[0].sign.name).toMatch(script);
    expect(result.chart?.navamsa?.text).toMatch(script);
    for (const placement of result.chart!.placements) {
      expect(placement.name).toMatch(script);
      expect(placement.nakshatra).toMatch(script);
    }
    expect(
      result.chart?.strengths.every((s) => s.label && script.test(s.label)),
    ).toBe(true);
  },
);

it('shows qualitative strengths and distinct planet copy for Asha on December 9', async () => {
  const { chart } = await buildChart(asha, 'en', approved, true, 'test', null, new Date('2026-12-09T13:20:00Z'));
  expect(chart?.strengths).toHaveLength(3);
  expect(chart?.strengths.every(strength => ['Supportive', 'Steady'].includes(strength.label ?? ''))).toBe(true);
  const { placements } = chart!;
  const lines = placements.flatMap(planet => planet.text ?? []);
  expect(lines.length).toBeGreaterThan(1);
  expect(new Set(lines).size).toBe(lines.length);
  expect(lines.filter(line => line.includes('advice from a teacher'))).toHaveLength(1);
});
