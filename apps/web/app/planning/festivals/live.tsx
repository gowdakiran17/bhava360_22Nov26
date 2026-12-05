'use client';

import { useCallback, type ComponentProps } from 'react';
import type { FestivalsDTO } from '../../../../api/src/consumer/festivals';
import { usePlanningProfile } from '../live-profile';
import { Festivals } from './festivals';

export function LiveFestivals(props: Pick<ComponentProps<typeof Festivals>, 'locale' | 'screen' | 'explicitLocale' | 'month' | 'date'>) {
  const { month, date } = props;
  const endpoint = useCallback(() => {
    const query = new URLSearchParams();
    if (month) query.set('month', month);
    if (date) query.set('date', date);
    return 'festivals' + (query.size ? '?' + query : '');
  }, [month, date]);
  const live = usePlanningProfile<FestivalsDTO>(props.locale, endpoint, 'festivals:' + props.screen + ':' + (month ?? '') + ':' + (date ?? ''));
  return <Festivals {...props} live={live} />;
}
