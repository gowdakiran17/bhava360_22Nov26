import { catalogue, type Locale } from '@bhava360/i18n';
import { localizedDateTime, timeRangeFormatter } from '../../../../lib/time-range';
import { optionalDate } from '../../../../lib/optional-date';
import type { HomeDTO } from '../../../../../api/src/consumer/home';
import type { FamilyDay, FamilyRow } from './family-view';
import type { Precision } from './fields';

export type FamilyProfile = {
  id: string;
  display_name: string;
  relation: string;
  time_precision: Precision;
  local_date?: string;
  local_time?: string;
  city?: string;
  birth_city?: Partial<Record<Locale, string>>;
};

export const relationLabels = {
  partner: 'peoplePartner', parent: 'peopleParent', sibling: 'peopleSibling',
  child: 'peopleChild', friend: 'peopleFriend', other: 'peopleOther', self: 'peopleSelf',
} as const;

function relationLabel(relation: string, locale: Locale) {
  const c = catalogue(locale);
  return Object.hasOwn(relationLabels, relation)
    ? c[relationLabels[relation as keyof typeof relationLabels]] : c.peopleOther;
}

export function familyRows(profiles: FamilyProfile[], active: string | null, locale: Locale): FamilyRow[] {
  const c = catalogue(locale);
  const selfFirst = [...profiles].sort((a, b) => Number(b.relation === 'self') - Number(a.relation === 'self'));
  return selfFirst.map(profile => {
    const self = profile.relation === 'self';
    const date = self && optionalDate(profile.local_date && profile.local_date + 'T00:00:00Z');
    const day = date ? localizedDateTime(locale, { dateStyle: 'medium', timeZone: 'UTC' })(date) : null;
    return {
      id: profile.id, name: profile.display_name,
      label: [profile.display_name, relationLabel(profile.relation, locale).toLocaleLowerCase(locale)].join(' · '),
      detail: [day, profile.birth_city?.[locale] ?? profile.city,
        profile.time_precision === 'unknown' && c.familyUnknown].filter(Boolean).join(' · '),
      badge: self ? c.peopleSelf : profile.id === active ? c.peopleActive : undefined,
    };
  });
}

export function familyDayDisplay(data: HomeDTO, profile: FamilyProfile, locale: Locale): FamilyDay {
  const c = catalogue(locale);
  const feed = data.feed;
  const focus = feed?.lifeArea;
  const unknown = data.timePrecision === 'unknown';
  const best = !unknown && focus?.area === 'study' ? focus.best : null;
  const time = best && timeRangeFormatter(locale, data.timeZone)(best);
  const date = new Date(data.localDate + 'T12:00:00Z');
  return {
    title: c.familyDay.replace('{name}', () => data.name),
    date: [localizedDateTime(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })(date),
      data.name, relationLabel(profile.relation, locale).toLocaleLowerCase(locale)].join(' · '),
    heading: focus?.headline || feed?.verdict || c.familyDay.replace('{name}', () => data.name),
    detail: feed?.aiLine ? null : feed?.reading,
    tone: focus?.tone,
    toneLabel: focus?.tone === 'Steady' ? c.familySteadyDay : undefined,
    rows: profile.relation === 'child' ? [
      { title: c.familyStudy, detail: time ? c.familyBest.replace('{time}', () => time) : c.familyStudyIdea, tone: time ? focus?.tone : undefined },
      { title: c.familySports, detail: c.familySportsIdea },
      { title: c.familyVisit, detail: c.familyVisitIdea },
    ] : [],
  };
}
