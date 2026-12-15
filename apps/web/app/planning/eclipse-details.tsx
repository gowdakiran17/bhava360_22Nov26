'use client';

import { localizedDateTime, timeRangeFormatter } from '../../lib/time-range';
import { useEffect, useState } from 'react';
import type { EclipsesDTO } from '../../../api/src/consumer/eclipses';
import { catalogue, type Locale } from '@bhava360/i18n';
import { Card, EmptyState, Skeleton } from '@bhava360/ui';
import { consumerFetch } from '../../lib/consumer-fetch';

export function EclipseDetails({ locale, profileId }: { locale: Locale; profileId: string }) {
  const c = catalogue(locale);
  const [revision, retry] = useState(0);
  const [data, setData] = useState<EclipsesDTO | 'error'>();
  useEffect(() => {
    const controller = new AbortController();
    setData(undefined);
    void consumerFetch('eclipses?lang=' + locale, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('Eclipses unavailable');
        const result: EclipsesDTO = await response.json();
        if (result.profileId !== profileId) throw new Error('Profile changed');
        if (!controller.signal.aborted) setData(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData('error');
      });
    return () => controller.abort();
  }, [locale, profileId, revision]);
  if (!data) return <Skeleton label={c.planningLiveLoading} />;
  if (data === 'error') return <>
    <EmptyState title={c.homeLiveError} />
    <button type="button" onClick={() => retry(value => value + 1)}>{c.homeLiveRetry}</button>
  </>;
  const format = localizedDateTime(locale, {
    dateStyle: 'medium', timeStyle: 'short', timeZone: data.timeZone,
  });
  const range = timeRangeFormatter(locale, data.timeZone);
  const eventDate = localizedDateTime(locale, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: data.timeZone,
  });
  const next = data.feed?.nextVisible;
  const year = new Date(data.localDate + 'T00:00:00Z');
  year.setUTCFullYear(year.getUTCFullYear() + 1);
  const events = data.feed?.events ?? [];
  const showNext = next && Date.parse(next.maximumUtc) < year.getTime();
  const rows = showNext && !events.some(event => event.maximumUtc === next.maximumUtc)
    ? [...events, next] : events;
  return <>
    {!rows.length && <p>{c.panEclipseNone}</p>}
    {rows.map(event => <div key={event.maximumUtc}><Card>
      <h3>{event.penumbral ? c.homePenumbral
        .replace('{date}', localizedDateTime(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: data.timeZone })(new Date(event.maximumUtc)))
        .replace('{time}', localizedDateTime(locale, { hour: 'numeric', timeZone: data.timeZone })(new Date(event.maximumUtc)))
        : event.kind === 'solar' ? c.panEclipseSolar : c.panEclipseLunar}</h3>
      <p>{event.visible ? c.panEclipseVisible : c.panEclipseNotVisible}</p>
      <p>{range({ startUtc: event.firstContactUtc, endUtc: event.lastContactUtc }, 'always')}</p>
      {!event.penumbral && <p>{c.panEclipseMaximum.replace('{time}', format(new Date(event.maximumUtc)))}</p>}
      {event.sutak && <p>{c.panEclipseSutak.replace('{times}', range(event.sutak, 'always'))}</p>}
    </Card></div>)}
    <Card title={c.planningEclipseTradition}><p>{c.planningEclipseTraditionCopy}</p></Card>
    <small>{c.planningEclipseEyeSafety}</small>
  </>;
}
