import { buildHome } from '../apps/api/src/consumer/home';
import { resolveBirth } from '../packages/core/src';
import type { Locale } from '../packages/i18n/src';

const locale = process.argv[2] as Locale;
const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
};
if (process.argv[3] === 'v14') {
  const meera = {
    id: 'meera', name: 'Meera', city: 'Delhi', timeZone, latitude: 28.6139, longitude: 77.209,
    birthInstantUtc: resolveBirth('2001-12-21', '22:30', timeZone), timePrecision: 'known' as const,
  };
  const port = {
    phrase: async (input: string) => ({ text: JSON.parse(input).sentences[0], attribution: '✦ AI' as const }),
  };
  const areas = ['work', 'family', 'tough'] as const;
  const now = new Date('2026-12-07T16:00:00Z');
  const results = await Promise.all(areas.map(area => buildHome(asha, 'today', locale, new Set(), true,
    'test', null, now, area === 'tough' ? undefined : port, {
      areas: [...areas], topics: [], area, family: [{ ...asha, relation: 'self' }, { ...meera, relation: 'child' }],
    })));
  process.stdout.write(JSON.stringify(results));
} else {
  const today = await buildHome(asha, 'today', locale, new Set(), true, 'test', '2027-01-08', new Date(), undefined, { areas: ['work'], topics: [], area: 'work' });
  process.stdout.write(JSON.stringify(today));
}
