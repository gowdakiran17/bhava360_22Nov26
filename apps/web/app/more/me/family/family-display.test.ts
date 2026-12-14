import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import type { HomeDTO } from '../../../../../api/src/consumer/home';
import { familyDayDisplay, familyRows, type FamilyProfile } from './family-display';

const asha: FamilyProfile = { id: 'a', display_name: 'Asha', relation: 'self', time_precision: 'known',
  local_date: '1999-01-20', birth_city: { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' } };
const dev: FamilyProfile = { id: 'd', display_name: 'Dev', relation: 'friend', time_precision: 'unknown' };

it.each(['en', 'kn', 'hi'] as const)('maps localized row badges and missing day sections in %s', locale => {
  const c = catalogue(locale);
  const before = familyRows([asha, dev], 'a', locale);
  const after = familyRows([asha, dev], 'd', locale);
  expect(before[0].detail).toContain(asha.birth_city?.[locale]);
  expect(before[1].badge).toBeUndefined();
  expect(after[1]).toMatchObject({ detail: c.familyUnknown, badge: c.peopleActive });
  const data = {
    profileId: dev.id, name: dev.display_name, city: 'Chennai', timeZone: 'Asia/Kolkata',
    localDate: '2026-12-07', instantUtc: '2026-12-07T12:00:00Z', timePrecision: 'unknown',
    period: 'today', start: '2026-12-07', end: '2026-12-07', feed: null,
  } satisfies HomeDTO;
  const day = familyDayDisplay(data, dev, locale);
  expect(day.title).toBe(c.familyDay.replace('{name}', 'Dev'));
  expect(day.rows).toEqual([]);
  const child = familyDayDisplay(data, { ...dev, relation: 'child' }, locale);
  expect(child.rows.map(row => row.title)).toEqual([c.familyStudy, c.familySports, c.familyVisit]);
  expect(child.rows.map(row => row.detail)).toEqual([c.familyStudyIdea, c.familySportsIdea, c.familyVisitIdea]);
  expect(child.rows.every(row => !row.tone)).toBe(true);
});
