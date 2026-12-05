import { catalogue, type Locale } from '@bhava360/i18n';
import { optionalDate } from '../../../lib/optional-date';
import type { AccountProfile } from '../account';

export type MeProfile = {
  id: string;
  name: string;
  avatar: string;
  relation: string;
  birth: string;
  detail: string;
};

const relationKeys = {
  self: 'peopleSelf',
  partner: 'peoplePartner',
  parent: 'peopleParent',
  sibling: 'peopleSibling',
  child: 'peopleChild',
  friend: 'peopleFriend',
  other: 'peopleOther',
} as const;
const dateLocale = { en: 'en-GB', kn: 'kn-IN', hi: 'hi-IN' };
const timeLocale = { ...dateLocale, en: 'en-US' };

export const profileLimit = 3;

export function formatProfile(
  row: AccountProfile,
  locale: Locale,
  index: number,
  city?: string,
): MeProfile {
  const c = catalogue(locale);
  const relation = Object.hasOwn(relationKeys, row.relation)
    ? c[relationKeys[row.relation as keyof typeof relationKeys]]
    : c.peopleOther;
  const birthDay = row.local_date && optionalDate(row.local_date + 'T00:00:00Z');
  const birthClock = row.local_time && optionalDate('2000-01-01T' + row.local_time + 'Z');
  const date = birthDay && new Intl.DateTimeFormat(dateLocale[locale], {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(birthDay);
  const time = row.time_precision === 'unknown'
    ? c.peopleUnknown
    : birthClock && new Intl.DateTimeFormat(timeLocale[locale], {
        hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC',
      }).format(birthClock);
  const birthTime = row.time_precision === 'approximate'
    ? time && time + ' (' + c.peopleApproximate + ')'
    : time;

  return {
    id: row.id,
    name: row.display_name,
    // Keep the existing avatar treatments without tying them to a person's name.
    avatar: ['asha', 'ravi', 'meera'][index % profileLimit],
    relation,
    birth: date ? c.meLiveBorn.replace('{details}', [date, birthTime, city].filter(Boolean).join(' · ')) : city ?? '',
    detail: [relation, [date, birthTime].filter(Boolean).join(', '), city].filter(Boolean).join(' · '),
  };
}

export type EditableBirth = Pick<AccountProfile, 'id' | 'local_date' | 'local_time' | 'time_precision'>;
