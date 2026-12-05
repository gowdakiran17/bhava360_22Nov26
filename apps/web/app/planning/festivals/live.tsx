'use client';

import { useCallback, type ComponentProps } from 'react';
import type { FestivalsDTO } from '../../../../api/src/consumer/festivals';
import { usePlanningProfile } from '../live-profile';
import { readPlanningPreference, usePlanningPreference } from '../reminders';
import { Festivals } from './festivals';

export function LiveFestivals(props: Pick<ComponentProps<typeof Festivals>, 'locale' | 'screen' | 'explicitLocale' | 'month' | 'date'>) {
  const { month, date } = props;
  const endpoint = useCallback((profile: { id: string }) => {
    const query = new URLSearchParams();
    query.set('calendarProfile', readPlanningPreference(profile.id, 'calendar-profile', 'amanta'));
    if (month) query.set('month', month);
    if (date) query.set('date', date);
    return 'festivals' + (query.size ? '?' + query : '');
  }, [month, date]);
  const live = usePlanningProfile<FestivalsDTO>(props.locale, endpoint, 'festivals:' + props.screen + ':' + (month ?? '') + ':' + (date ?? ''));
  const [calendarProfile, saveCalendarProfile] = usePlanningPreference(live.active, 'calendar-profile', 'amanta');
  function setCalendarProfile(value: string) {
    if (value === calendarProfile) return;
    saveCalendarProfile(value);
    live.retry();
  }
  return <Festivals {...props} live={live} calendarProfile={calendarProfile} setCalendarProfile={setCalendarProfile} />;
}
