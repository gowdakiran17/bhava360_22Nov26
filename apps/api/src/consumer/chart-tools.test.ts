import { expect, it } from 'vitest';
import { detailsProfiles } from '../../../../e2e/chart-details-fixtures.mjs';
import { buildChartTool, isChartToolView, supportBands } from './chart-tools';

const now = new Date('2026-12-06T08:30:00Z');
const [asha, ravi, dev] = detailsProfiles;
const empty = new Set<string>();

it.each(['reading', 'yogas', 'doshas', 'strength', 'ashtakavarga'] as const)(
  'builds a public %s view from synthetic profiles', async view => {
    expect(isChartToolView(view)).toBe(true);
    const result = await buildChartTool(view, asha, 'en', empty, true, 'test', null, now);
    const other = await buildChartTool(view, ravi, 'en', empty, true, 'test', null, now);
    const unknown = await buildChartTool(view, dev, 'en', empty, true, 'test', null, now);
    expect(result.profileId).toBe('asha');
    expect(other.profileId).toBe('ravi');
    expect(result.feed?.missingBirthTime).toBe(false);
    expect(unknown.feed?.missingBirthTime).toBe(true);
    expect(JSON.stringify([result, other, unknown])).not.toMatch(/"admin"|"ruleId"|"witnesses"|"bindus?"|"scores?"|"total"|"rupas"|"degree"/i);
    expect(await buildChartTool(view, asha, 'en', empty, false, 'test', null, now)).toEqual({ profileId: 'asha', feed: null });
    if (view === 'reading') {
      expect(result.feed?.rows[0]).toMatchObject({ planet: 'jupiter', house: 11 });
      expect(unknown.feed?.rows.every(row => 'house' in row && row.house === null)).toBe(true);
    }
    if (view === 'strength') expect(result.feed?.rows).toHaveLength(7);
    if (view === 'doshas') expect(result.feed?.rows.find(row => 'kind' in row && row.kind === 'mangal')).toHaveProperty('present');
    if (view === 'ashtakavarga') {
      expect(result.feed?.rows).toHaveLength(12);
      expect(unknown.feed?.rows).toEqual([]);
    }
  }, 20000,
);

it('does not publish unapproved natal copy', async () => {
  const reading = await buildChartTool('reading', asha, 'en', empty, true, 'production', null, now);
  expect(reading.feed?.rows.every(row => 'line' in row && row.line === null)).toBe(true);
  const yogas = await buildChartTool('yogas', asha, 'en', empty, true, 'production', null, now);
  expect(yogas.feed?.rows.some(row => 'kind' in row && row.kind === 'durudhara')).toBe(false);
});

it('ranks house support by sign from the ascendant and preserves ties', () => {
  expect(supportBands([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 2).find(row => row.house === 11))
    .toEqual({ house: 11, band: 'supported' });
  expect(supportBands(Array(12).fill(28), 5).every(row => row.band === 'steady')).toBe(true);
});
