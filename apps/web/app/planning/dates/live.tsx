'use client';

import { useCallback, type ComponentProps } from 'react';
import type { DatesDTO } from '../../../../api/src/consumer/dates';
import { usePlanningProfile } from '../live-profile';
import { Dates } from './dates';
import type { Activity } from './events';
import { defaultRange } from './range-values';

export function LiveDates(props: Pick<ComponentProps<typeof Dates>, 'locale' | 'view' | 'preserveLocale' | 'search'>) {
  const { locale, view, search } = props;
  const { activity, from, to, partner, date } = search ?? {};
  const endpoint = useCallback((profile: { id: string; timeZone: string }) => {
    if (view !== 'results') return null;
    const range = defaultRange(profile.timeZone, date);
    // Use a new cache key for responses that include the calendar day tones.
    const query = new URLSearchParams({
      v: '3',
      activity: (activity ?? 'griha-pravesha') satisfies Activity,
      lang: locale,
      from: from ?? range.from,
      to: to ?? range.to,
    });
    if (date) query.set('date', date);
    if (partner && partner !== profile.id && view === 'results') query.set('partner', partner);
    return 'dates?' + query;
  }, [view, activity, from, to, partner, date, locale]);
  const live = usePlanningProfile<DatesDTO>(locale, endpoint, 'dates-v3:' + JSON.stringify([view, activity, from, to, partner, date]));
  return <Dates {...props} live={live} />;
}
