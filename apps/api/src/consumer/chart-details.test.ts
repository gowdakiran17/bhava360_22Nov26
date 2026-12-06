import { expect, it } from 'vitest';
import { kbJson } from '@bhava360/core/kb-json';
import { detailsProfiles } from '../../../../e2e/chart-details-fixtures.mjs';
import { buildChartDetails } from './chart-details';
import { getVedicEngine } from './runtime';

const now = new Date('2026-12-06T04:30:00Z');
const technical = /vedic\.|"(?:ruleIds?|witness(?:es)?|evidence|longitude|speed|confidence|score|total|admin|calculation)"/i;

it.each(detailsProfiles)('projects natal facts and approved wording for $name', async profile => {
  const engine = await getVedicEngine();
  const facts = engine.computeFacts(profile);
  const strength = engine.computeStrength({ ...profile, periodInstantUtc: now.toISOString() }).public;
  const { resources } = kbJson('admin/vedic');
  const signs = resources['vedic/signs/catalog.yaml'].signs as { id: string; lord: keyof typeof facts.grahas }[];
  const distances = resources['vedic/aspects/full-graha.yaml'].inclusive_distances;
  const dto = await buildChartDetails(profile, 'en', new Set(), true, 'test', null, now);
  const { houses, planets } = dto.feed!;
  const unknown = profile.timePrecision === 'unknown';

  expect(Object.keys(dto).sort()).toEqual(['city', 'feed', 'localDate', 'name', 'profileId', 'timeZone']);
  expect(planets).toHaveLength(9);
  expect(houses.map(h => h.number)).toEqual(unknown ? [] : Array.from({ length: 12 }, (_, i) => i + 1));
  for (const planet of planets) {
    const { sign, house, nakshatra, pada, retrograde } = facts.grahas[planet.key];
    expect(planet).toMatchObject({ sign, house, nakshatra: nakshatra.number, pada, retrograde });
    expect(planet.tone).toBe(strength.planets[planet.key]?.tone ?? null);
    expect([...planet.companions].sort()).toEqual(Object.entries(facts.grahas)
      .filter(([key, p]) => key !== planet.key && p.sign === sign).map(([key]) => key).sort());
    expect(planet.signLine).toMatch(/\b(?:may|can)\b/i);
    if (unknown) expect(planet.houseLine).toBeNull();
    else expect(planet.houseLine).toMatch(/\b(?:may|can)\b/i);
  }
  for (const house of houses) {
    const sign = (facts.lagna!.sign + house.number - 2) % 12 + 1;
    const key = signs[sign - 1].lord;
    const ruler = facts.grahas[key];
    expect(house).toMatchObject({
      sign,
      ruler: { key, sign: ruler.sign, house: ruler.house },
      rulerStar: { nakshatra: ruler.nakshatra.number, pada: ruler.pada },
      tone: strength.houses?.[house.number - 1]?.tone ?? null,
    });
    expect([...house.occupants].sort()).toEqual(Object.entries(facts.grahas)
      .filter(([, p]) => p.house === house.number).map(([planet]) => planet).sort());
    const received = Object.entries(facts.grahas)
      .filter(([planet, p]) => distances[planet].some((step: number) => (p.sign + step - 2) % 12 + 1 === sign))
      .map(([planet]) => planet).sort();
    expect([...house.aspects].sort()).toEqual(received);
    // These fixtures' eighth-house ruler lines contain wording rejected by validPhrasing.
    if (ruler.house === 8) expect(house.line).toBeNull();
    else expect(house.line).toMatch(/\b(?:may|can)\b/i);
  }
  expect(JSON.stringify(dto)).not.toMatch(technical);

  const unapproved = await buildChartDetails(profile, 'en', new Set(), true, 'production', null, now);
  expect(unapproved.feed!.planets.every(p => p.signLine === null && p.houseLine === null)).toBe(true);
  expect(unapproved.feed!.houses.every(h => h.line === null)).toBe(true);
  const sunSign = signs[facts.grahas.sun.sign - 1].id;
  const approved = new Set([`vedic.planets-in-signs.sun-${sunSign}`]);
  const partial = await buildChartDetails(profile, 'en', approved, true, 'production', null, now);
  expect(partial.feed!.planets.filter(p => p.signLine).map(p => [p.key, p.signLine]))
    .toEqual([['sun', planets.find(p => p.key === 'sun')!.signLine]]);
  expect(partial.feed!.planets.every(p => p.houseLine === null)).toBe(true);
  expect(partial.feed!.houses.every(h => h.line === null)).toBe(true);
  expect(JSON.stringify(partial)).not.toMatch(technical);
}, 20000);

it('returns a disabled feed and accepts date pins only in test', async () => {
  const [asha] = detailsProfiles;
  await expect(buildChartDetails(asha, 'en', new Set(), false, 'test', '2026-12-07', now))
    .resolves.toMatchObject({ profileId: asha.id, localDate: '2026-12-07', feed: null });
  await expect(buildChartDetails(asha, 'en', new Set(), false, 'production', '2026-12-07', now)).rejects.toThrow();
});
