'use client';

import { useCallback } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { DatesDTO } from '../../../../../api/src/consumer/dates';
import { dateTone, groupDates, rankDates, windowTime } from '../../dates/live-results';
import { defaultRange } from '../../dates/range-values';
import { civilDate, usePlanningProfile } from '../../live-profile';

export function deliveryRows(data: DatesDTO, locale: Locale) {
  const c = catalogue(locale);
  const days = [...groupDates(data.feed?.windows ?? []).values()].flatMap(month => [...month.values()]);
  return rankDates(days, c.supportive, c.takeCare, date => dateTone(data, date, c))
    .slice(0, 2).sort((left, right) => left.day.date.localeCompare(right.day.date))
    .map(({ day, window, tone }) => ({
      date: day.date,
      label: civilDate(locale, day.date, { weekday: 'short', day: 'numeric', month: 'short' }),
      time: windowTime(window, locale, data.timeZone),
      tone: tone ?? window.localized_tone,
    }));
}

export function DeliveryDays({ locale, profileId }: { locale: Locale; profileId: string }) {
  const c = catalogue(locale);
  const endpoint = useCallback((profile: { id: string; timeZone: string }) => profile.id === profileId
    ? 'dates?' + new URLSearchParams({ ...defaultRange(profile.timeZone), activity: 'vehicle-purchase', lang: locale })
    : null, [locale, profileId]);
  const live = usePlanningProfile<DatesDTO>(locale, endpoint, 'vehicle-delivery:' + profileId);
  if (live.status === 'loading') return <p role="status">{c.planningLiveLoading}</p>;
  if (live.status === 'error') return <p role="alert">{c.homeLiveError}{' '}
    <button type="button" onClick={live.retry}>{c.homeLiveRetry}</button>
  </p>;
  const rows = live.data?.profileId === profileId ? deliveryRows(live.data, locale) : [];
  return rows.length ? <ul className="vehicle-delivery">
    {rows.map(row => <li key={row.date}>
      <time dateTime={row.date}>{row.label}</time>
      <span>{row.time}</span>
      <strong>{row.tone}</strong>
    </li>)}
  </ul> : <p>{c.datesNoWindows}</p>;
}
