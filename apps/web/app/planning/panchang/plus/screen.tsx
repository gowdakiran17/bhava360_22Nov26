'use client';

import { useCallback, useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, EmptyState } from '@bhava360/ui';
import type { PanchangPlusDTO } from '../../../../../api/src/consumer/panchang-plus';
import type { PanchangDTO } from '../../../../../api/src/consumer/panchang';
import { civilDate, PlanningFeedState, PlanningProfileSwitch, usePlanningProfile } from '../../live-profile';
import { timeRangeFormatter } from '../../../../lib/time-range';
import { consumerFetch } from '../../../../lib/consumer-fetch';
import { PlanningSegment } from '../planning-segment';
import { panchangHref, PlusRow } from './block';
import { rhythms, summary, views, type View } from './views';

type Copy = ReturnType<typeof catalogue>;
type Window = { startUtc: string; endUtc: string };
type ScheduleSlot = Window & ({ label: string } | { lord: string });

function Schedule({ c, slots, at, range }: {
  c: Copy;
  slots: ScheduleSlot[];
  at: number;
  range: ReturnType<typeof timeRangeFormatter>;
}) {
  return <ul className="plus-card plus-schedule">
    {slots.map(slot => {
      const name = 'label' in slot ? slot.label : slot.lord;
      const key = name.charAt(0).toUpperCase() + name.slice(1);
      const rhythm = rhythms[name as keyof typeof rhythms];
      const start = new Date(slot.startUtc);
      const end = new Date(slot.endUtc);
      const current = start.getTime() <= at && at < end.getTime();
      const style = rhythm === 'panLiveSupportive' ? 'plusHarmonious'
        : rhythm === 'panLiveSteady' ? 'plusNeutral' : 'plusDifferent';
      return <li key={slot.startUtc} aria-current={current ? 'time' : undefined}>
        <b>{range(slot)}</b>
        <span><strong>{c[('plus' + key) as keyof Copy]}</strong>
          <small>{c[('plusUse' + key) as keyof Copy]}</small></span>
        {rhythm && <span className="plus-badge" data-rhythm={style}>{c[rhythm]}</span>}
      </li>;
    })}
  </ul>;
}

export function ScheduleTabs({ data, locale, view, at }: {
  data: PanchangDTO;
  locale: Locale;
  view: 'choghadiya' | 'hora';
  at: number;
}) {
  const c = catalogue(locale);
  const range = timeRangeFormatter(locale, data.timeZone);
  const windows = data.feed?.windows;
  const day = view === 'hora' ? windows?.hora?.slice(0, 12) : windows?.choghadiya?.day;
  const beforeSunrise = data.feed?.sunriseUtc && at < Date.parse(data.feed.sunriseUtc);
  const night = beforeSunrise && windows?.previousNight
    ? view === 'hora' ? windows.previousNight.hora : windows.previousNight.choghadiya
    : view === 'hora' ? windows?.hora?.slice(12) : windows?.choghadiya?.night;
  const inNight = night?.some(slot => Date.parse(slot.startUtc) <= at && at < Date.parse(slot.endUtc));
  const [selected, select] = useState<'day' | 'night'>();
  const period = selected ?? (inNight ? 'night' : 'day');
  const slots = period === 'night' ? night : day;
  return <>
    <p className="plus-intro">{view === 'hora' ? c.plusHoraIntro : c.plusChoghadiyaIntro}</p>
    <div className="plus-switch" role="group" aria-label={c[summary[view][0]]}>
      <button type="button" aria-pressed={period === 'day'} onClick={() => select('day')}>{c.plusDay}</button>
      <button type="button" aria-pressed={period === 'night'} onClick={() => select('night')}>{c.plusNight}</button>
    </div>
    {slots?.length ? <Schedule c={c} slots={slots} at={at} range={range} />
      : <EmptyState title={c.panNoSchedule} />}
    {view === 'choghadiya' && <p>{c.plusRhythmHint}</p>}
  </>;
}

type TravelDays = Extract<NonNullable<PanchangPlusDTO['feed']>, { view: 'travel' }>['days'];

export function TravelWeek({ days, locale, timeZone }: { days: TravelDays; locale: Locale; timeZone: string }) {
  const c = catalogue(locale);
  const range = timeRangeFormatter(locale, timeZone);
  const directionNames: Record<string, string> = {
    north: c.plusDirectionN, east: c.plusDirectionE, south: c.plusDirectionS, west: c.plusDirectionW,
  };
  return <section className="plus-group">
    <div className="plus-heading"><h2>{c.plusTravelWeek}</h2></div>
    <p>{c.panDishaMeaning}</p>
    <p>{c.panPauseMeaning}</p>
    {days.map(day => <section key={day.date} className="plus-card plus-travel-day">
      <h3>{civilDate(locale, day.date, { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
      {day.direction && <p>{c.panTravelDirection.replace('{direction}', directionNames[day.direction])}</p>}
      {day.windows.length ? <ul className="plus-week">
        {day.windows.map(window => <li key={window.startUtc}>
          <span>{window.tone === 'pause' ? c.panPause : window.tone === 'supportive' ? c.panLiveSupportive : c.panLiveSteady}</span>
          <strong>{range(window)}</strong>
        </li>)}
      </ul> : <p>{c.panTravelEmpty}</p>}
    </section>)}
  </section>;
}

async function loadPlus(path: string, signal: AbortSignal): Promise<PanchangDTO | PanchangPlusDTO> {
  async function fetchFeed(endpoint: string) {
    const response = await consumerFetch(endpoint, { signal, cache: 'no-store' });
    if (!response.ok) throw response.status;
    return response.json();
  }
  const result: PanchangDTO | PanchangPlusDTO = await fetchFeed(path);
  if ('instantUtc' in result || result.feed?.view !== 'travel') return result;
  const days = [...result.feed.days];
  let next = result.feed.next;
  for (let batch = 0; next && batch < 3; batch++) {
    const portion: PanchangPlusDTO = await fetchFeed(path + '&from=' + encodeURIComponent(next));
    if (portion.profileId !== result.profileId || portion.localDate !== result.localDate ||
      portion.feed?.view !== 'travel') throw 503;
    days.push(...portion.feed.days);
    next = portion.feed.next;
  }
  if (next) throw 503;
  return { ...result, feed: { ...result.feed, days, next } };
}

export function PanchangPlus({ locale, keepLocale = false, view }: {
  locale: Locale;
  keepLocale?: boolean;
  view: View;
}) {
  const c = catalogue(locale);
  const [profiles, openProfiles] = useState(false);
  const [at, setAt] = useState(() => Date.now());
  const endpoint = useCallback(() => view === 'travel' || view === 'yogas'
    ? 'panchang-plus?view=' + view + '&lang=' + locale : 'panchang?shape=2&lang=' + locale, [view, locale]);
  const live = usePlanningProfile<PanchangDTO | PanchangPlusDTO>(locale, endpoint, null, loadPlus);
  const href = (path: string) => panchangHref(path, locale, keepLocale);
  useEffect(() => {
    const timer = window.setInterval(() => setAt(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const data = live.data;
  const plus = data && !('instantUtc' in data) ? data.feed : null;
  const format = data && new Intl.DateTimeFormat(locale, {
    hour: 'numeric', minute: '2-digit', timeZone: data.timeZone,
  });
  return <main className="phone-shell plus plus-shell" lang={locale}>
    <header className="plus-header">
      <h1>{c.navPlanning}</h1>
      <button type="button" className="plus-orb" aria-label={c.dsSwitch} onClick={() => openProfiles(true)} />
    </header>
    <div className="plus-content">
      <PlanningSegment active="panchang" plannerHref={href('/planning')}
        panchangHref={href('/planning/panchang')} locale={locale} />
      <nav className="plus-tabs" aria-label={c.panTitle}>
        {views.map(id => <a key={id} href={href('/planning/panchang/' + id)}
          aria-current={id === view ? 'page' : undefined}>{c[summary[id][0]]}</a>)}
      </nav>
      <PlanningFeedState locale={locale} live={live} />
      {live.status === 'empty' && live.active && <EmptyState title={c.panNoSchedule} />}
      {data && format && <div className="plus-clock">
        <h2>{civilDate(locale, data.localDate, { dateStyle: 'full' })} · {data.city}</h2>
        <p>{c.panLiveNow.replace('{time}', format.format(at))}</p>
      </div>}
      {data && 'instantUtc' in data && (view === 'hora' || view === 'choghadiya') &&
        <ScheduleTabs key={data.profileId} data={data} locale={locale} view={view} at={at} />}
      {data && plus?.view === 'travel' && <>
        {plus.hasBirthTime ? <TravelWeek days={plus.days} locale={locale} timeZone={data.timeZone} />
          : <EmptyState title={c.panTravelBirthTime} />}
        <div className="plus-custom">
          <span className="plus-tag">{c.plusOptional}</span>
          <p>{c.plusCurd}</p>
        </div>
        <div className="plus-card">
          <PlusRow title={c.plusPlanTrip} description={c.panLiveTravelSummary} icon="compass"
            href={href('/planning/dates/range?activity=travel')} />
        </div>
        <p className="plus-road">{c.plusRoad}</p>
      </>}
      {data && plus?.view === 'yogas' && <section className="plus-group">
        <div className="plus-heading"><h2>{c.panYogaNext}</h2></div>
        {plus.yogas.length ? <div className="plus-card">
          {plus.yogas.map(yoga => <PlusRow key={yoga.kind + yoga.startUtc}
            title={yoga.kind === 'amrita' ? c.plusAmritSiddhi : c.plusSarvarthaSiddhi}
            description={new Intl.DateTimeFormat(locale, {
              dateStyle: 'medium', timeStyle: 'short', timeZone: data.timeZone,
            }).formatRange(new Date(yoga.startUtc), new Date(yoga.endUtc))} />)}
        </div> : <EmptyState title={c.panYogaEmpty} />}
        <ul className="plus-meanings"><li>{c.plusSarvarthaMeaning}</li><li>{c.plusAmritMeaning}</li></ul>
      </section>}
      <footer>{c.footer}</footer>
    </div>
    <BottomNav floating active="planning" label={c.navigation}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }} />
    <PlanningProfileSwitch locale={locale} live={live} open={profiles} close={() => openProfiles(false)} />
  </main>;
}
