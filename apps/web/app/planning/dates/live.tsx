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
    if (view === 'pick' || view === 'range') return null;
    const range = defaultRange(profile.timeZone, date);
    const query = new URLSearchParams({
      activity: view === 'child' ? 'first-food' : (activity ?? 'griha-pravesha') satisfies Activity,
      from: from ?? range.from,
      to: to ?? range.to,
    });
    if (date) query.set('date', date);
    if (partner && partner !== profile.id && view === 'results') query.set('partner', partner);
    return 'dates?' + query;
  }, [view, activity, from, to, partner, date]);
  const live = usePlanningProfile<DatesDTO>(locale, endpoint, 'dates:' + JSON.stringify([view, activity, from, to, partner, date]));
  return <Dates {...props} live={live} />;
}
