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
      expect(placement).toMatchObject({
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
    expect(p).not.toHaveProperty('degree');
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

it.each(['en', 'kn', 'hi'] as const)('projects stable D4, D7 and D10 readings in %s', async locale => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const facts = engine.computeFacts(asha);
  const { chart } = await buildChart(asha, locale, new Set(), true, 'test', null, now);
  const withheld = await buildChart(asha, locale, new Set(), true, 'production', null, now);
  const unknown = await buildChart({ ...asha, timePrecision: 'unknown' }, locale, new Set(), true, 'test', null, now);
  for (const [key, field] of [['D4', 'homeDivision'], ['D7', 'childrenDivision'], ['D10', 'careerDivision']] as const) {
    const data = chart?.[field];
    expect(data?.placements).toHaveLength(9);
    expect(data?.placements.find(row => row.key === 'Moon')?.sign.number).toBe(facts.vargas[key].positions.moon.sign);
    if (facts.vargas[key].positions.lagna?.interpretationSign) expect(data?.text, key).toBeTruthy();
    expect(withheld.chart?.[field]?.text).toBeNull();
    expect(unknown.chart?.[field]?.text).toBeNull();
    expect(unknown.chart?.[field]?.placements.every(row => row.house === null)).toBe(true);
  }
});

it('uses the approved rule for each mover rather than applying Jupiter to all bodies', async () => {
  const { buildTransits } = await import('./transits');
  const { kbJson } = await import('@bhava360/core/kb-json');
  const rules = kbJson('admin/vedic').rules;
  const approved = new Set(Object.keys(rules).filter(id => id.startsWith('vedic.transits.')));
  const { feed } = await buildTransits(asha, 'sky', 'en', approved, true, 'production', null, now);
  if (feed?.view !== 'sky') throw new Error('Missing sky');
  const rows = feed.movers.filter(row => row.body !== 'saturn' && row.body !== 'ketu');
  expect(rows.length).toBeGreaterThan(3);
  for (const row of rows) {
    const id = 'vedic.transits.' + row.body + '-moon-house-' + row.fromMoon;
    expect(row.tone).toBe(rules[id]?.rule.evidence?.direction ?? null);
  }
  const hidden = await buildTransits(asha, 'sky', 'en', new Set(), true, 'production', null, now);
  if (hidden.feed?.view !== 'sky') throw new Error('Missing sky');
  expect(hidden.feed.movers.filter(row => row.body !== 'saturn').every(row => row.tone === null)).toBe(true);
});

it.each(['en', 'kn', 'hi'] as const)('requires separate approval for each stable division in %s', async locale => {
  const kabir = {
    ...asha, id: 'kabir', name: 'Kabir', city: 'Mumbai', latitude: 19.076, longitude: 72.8777,
    birthInstantUtc: resolveBirth('1978-06-09', '07:15', 'Asia/Kolkata'),
  };
  const fields = ['homeDivision', 'childrenDivision', 'careerDivision'] as const;
  for (const [index, division] of ['d4', 'd7', 'd10'].entries()) {
    const allowed = new Set(['vedic.vargas.' + division + '-placement']);
    const { chart } = await buildChart(kabir, locale, allowed, true, 'production', null, now);
    for (const [i, field] of fields.entries()) {
      expect(chart?.[field]?.rising).toBeDefined();
      if (index === i) expect(chart?.[field]?.text).toBeTruthy();
      else expect(chart?.[field]?.text).toBeNull();
    }
  }
});
