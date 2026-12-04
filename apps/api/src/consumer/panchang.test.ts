import { readFileSync } from 'node:fs';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { createVedicEngine } from '@bhava360/engine-vedic';
import { beforeAll, expect, it } from 'vitest';
import { parse } from 'yaml';
import { buildPanchang } from './panchang';

const fixture = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: 'Asia/Kolkata',
  birthInstantUtc: '1999-01-20T08:30:00Z',
  timePrecision: 'known',
} as const;
const kb = new URL('../../../../kb/', import.meta.url);
function yaml(path: string) {
  return parse(readFileSync(new URL(path, kb), 'utf8'));
}
const yogas: string[] = yaml('vedic/panchang/limb-tables.yaml').yoga;
const observations = new Map<string, Date>();

beforeAll(async () => {
  const engine = createVedicEngine(await createSwissEphemeris());
  const start = Date.parse('2026-12-03T06:30:00Z');
  for (let step = 0; step < 70 && observations.size < yogas.length; step++) {
    const now = new Date(start + step * 12 * 3600_000);
    const { yoga } = engine.computePanchang({ ...fixture, instantUtc: now.toISOString() });
    if (!observations.has(yoga.name)) observations.set(yoga.name, now);
  }
}, 30_000);

it.each([['kn', /^\p{Script=Kannada}+$/u], ['hi', /^\p{Script=Devanagari}+$/u]] as const)(
  'uses the %s glossary spelling for all 27 calendar yogas',
  async (locale, script) => {
    const { terms } = yaml(`glossary/locales/${locale}.yaml`);
    expect(observations.size).toBe(27);
    for (const name of yogas) {
      const expected = terms[name.toLowerCase() + '-calendar-yoga'];
      expect(expected, name).toMatch(script);
      const result = await buildPanchang(fixture, locale, new Set(), true, 'test', null, observations.get(name)!);
      expect(result.feed?.yoga.name, name).toBe(expected);
    }
  },
  120_000,
);
