import { namingSoundLabels } from '../apps/api/src/consumer/naming-sounds';
import type { Locale } from '../packages/i18n/src';
import { buildBabyNames, checkBabyName } from '../apps/api/src/consumer/baby-names';

const locale = process.argv[2] as Locale;
const environment = process.argv[3] ?? 'test';
const timeZone = 'Asia/Kolkata';
const kabir = {
  id: 'kabir', name: 'Kabir', city: 'Mumbai', latitude: 19.076, longitude: 72.8777,
  birthInstantUtc: '1978-06-09T01:45:00Z', timeZone, timePrecision: 'known' as const,
};
const dev = {
  id: 'dev', name: 'Dev', city: 'Chennai', latitude: 13.0827, longitude: 80.2707,
  birthInstantUtc: '1995-01-05T06:30:00Z', timeZone, timePrecision: 'unknown' as const,
};
const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', latitude: 12.9716, longitude: 77.5946,
  birthInstantUtc: '1999-01-20T08:30:00Z', timeZone, timePrecision: 'known' as const,
};
const scriptNames = { en: 'Satya', kn: 'ಸತ್ಯ', hi: 'सत्य' };
const [knownTime, unknownTime, dueDate, knownCheck, chosenCheck, tharunCheck, ashaFeed, masterCheck] = await Promise.all([
  buildBabyNames(kabir, locale, new Set(), true, environment, null),
  buildBabyNames(dev, locale, new Set(), true, environment, null),
  buildBabyNames(kabir, locale, new Set(), true, environment, null, undefined, undefined, '2027-04-07'),
  checkBabyName(kabir, new Set(), true, environment, { name: 'Himanshu' }, undefined, locale),
  checkBabyName(dev, new Set(), true, environment, { name: scriptNames[locale], pada: 2 }, undefined, locale),
  checkBabyName(asha, new Set(), true, environment, { name: 'Tharun' }, undefined, locale),
  buildBabyNames(asha, locale, new Set(), true, environment, null),
  checkBabyName(asha, new Set(), true, environment, { name: 'Asha' }, undefined, locale),
]);
process.stdout.write(JSON.stringify({ kabir: knownTime, dev: unknownTime, due: dueDate, knownCheck, chosenCheck, tharunCheck, masterCheck, labels: namingSoundLabels(locale),
  asha: { ...ashaFeed, feed: ashaFeed.feed && { ...ashaFeed.feed, names: [] } },
}));
