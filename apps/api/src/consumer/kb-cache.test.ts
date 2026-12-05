import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';
import { catalogue } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';

const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone: 'Asia/Kolkata',
  birthInstantUtc: '1999-01-20T08:30:00Z',
  timePrecision: 'known',
} as const;

it('reads each KB JSON file once across live consumer responses', async () => {
  const read = vi.spyOn(fs, 'readFileSync');
  syncBuiltinESMExports();
  try {
    // Load the builders after installing the spy so module initialization counts.
    const [
      { buildHome }, { buildPlanner }, { buildAsk },
      { buildReportsHub, buildYearAhead }, { buildTransits }, { buildDasha },
      { buildChart }, { buildPanchang },
    ] = await Promise.all([
      import('./home'), import('./planner'), import('./ask'), import('./reports'),
      import('./transits'), import('./dasha'), import('./chart'), import('./panchang'),
    ]);
    const options = {
      locale: 'en',
      approvedRules: new Set([
        'vedic.muhurta.vehicle-purchase',
        'vedic.muhurta.window-supportive',
        'vedic.muhurta.window-steady',
      ]),
      enabled: true,
      environment: 'test',
      pin: '2026-12-03',
      now: new Date('2026-12-03T00:00:00Z'),
    } as const;
    const args = [
      options.locale, options.approvedRules, options.enabled,
      options.environment, options.pin, options.now,
    ] as const;
    const builders = {
      home: () => buildHome(asha, 'today', ...args),
      planner: () => buildPlanner(asha, ...args),
      ask: () => buildAsk(asha, catalogue('en').askCar, ...args),
      reports: () => buildReportsHub(asha, options),
      yearAhead: () => buildYearAhead(asha, 2027, options),
      transits: () => buildTransits(asha, 'sky', ...args),
      dasha: () => buildDasha(asha, ...args),
      chart: () => buildChart(asha, ...args),
      panchang: () => buildPanchang(asha, ...args),
    };

    async function responses() {
      const bodies: Record<string, string> = {};
      for (const [route, build] of Object.entries(builders)) {
        const response = await build();
        expect(response.profileId, route).toBe(asha.id);
        expect('chart' in response ? response.chart : response.feed, route).toBeTruthy();
        bodies[route] = JSON.stringify(response);
      }
      return bodies;
    }

    const first = await responses();
    expect(await responses()).toEqual(first);

    const { kbJson } = await import('@bhava360/core/kb-json');
    const vedic = kbJson('admin/vedic');
    const nakshatras = vedic.resources['vedic/nakshatras/catalog.yaml'].nakshatras;
    expect(kbJson('admin/vedic')).toBe(vedic);
    expect(Object.isFrozen(vedic)).toBe(true);
    expect(Object.isFrozen(nakshatras)).toBe(true);
    expect(Object.isFrozen(nakshatras[0])).toBe(true);

    const reads = new Map<string, number>();
    for (const [file] of read.mock.calls) {
      if (typeof file === 'number') continue;
      const path = file instanceof URL ? fileURLToPath(file) : file.toString();
      const match = path.replaceAll('\\', '/').match(/(?:^|\/)kb\/dist-json\/(.+\.json)$/);
      if (match) reads.set(match[1], (reads.get(match[1]) ?? 0) + 1);
    }
    expect(reads.get('admin/vedic.json')).toBe(1);
    expect(reads.get('public/locales/en.json')).toBe(1);
    expect([...reads].filter(([, count]) => count > 1)).toEqual([]);
  } finally {
    read.mockRestore();
    syncBuiltinESMExports();
  }
}, 120_000);
