'use client';

import { useCallback, useEffect, useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, EmptyState, GlyphIcon } from '@bhava360/ui';
import type { PanchangPlusDTO } from '../../../../../api/src/consumer/panchang-plus';
import type { PanchangDTO } from '../../../../../api/src/consumer/panchang';
import { civilDate, PlanningFeedState, PlanningProfileSwitch, usePlanningProfile } from '../../live-profile';
import { localizedDateTime, timeRangeFormatter } from '../../../../lib/time-range';
import { consumerFetch } from '../../../../lib/consumer-fetch';
import { PlanningSegment } from '../planning-segment';
import { panchangHref, PlusRow } from './block';
import { HoraExplorer } from './explorer';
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
          <small>{'label' in slot ? c[('plusUse' + key) as keyof Copy] : c.panNoData}</small></span>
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
  const [direction, setDirection] = useState('');
  const [date, setDate] = useState(days[0]?.date ?? '');
  const directionNames: Record<string, string> = {
    north: c.plusDirectionN, east: c.plusDirectionE, south: c.plusDirectionS, west: c.plusDirectionW,
  };
  return <section className="plus-group">
    <div className="plus-heading"><h2>{c.plusTravelWeek}</h2></div>
    <p>{c.panDishaMeaning}</p>
    <p>{c.panPauseMeaning}</p>
    <div className="plus-switch" role="group" aria-label={c.figTravelDirection}>
      {Object.entries(directionNames).map(([key, name]) => <button type="button" key={key}
        aria-pressed={direction === key} onClick={() => setDirection(value => value === key ? '' : key)}>{name}</button>)}
    </div>
    {days.length > 0 && <label className="plus-travel-date">{c.dsDate}
      <select value={date} onChange={event => setDate(event.target.value)}>
        {days.map(day => <option value={day.date} key={day.date}>
          {civilDate(locale, day.date, { weekday: 'short', month: 'short', day: 'numeric' })}
        </option>)}
      </select>
    </label>}
    {direction && <div className="plus-card plus-travel-day">
      <h3>{c.figTravelNote}</h3>
      <p>{days.find(day => day.date === date)?.direction === direction
        ? c.panTravelDirection.replace('{direction}', directionNames[direction]) : c.panDishaMeaning}</p>
    </div>}
    {days.filter(day => !direction || (day.date >= date && day.direction !== direction)).map(day => <section key={day.date} className="plus-card plus-travel-day">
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

type PlusFeed = (PanchangDTO & { tomorrow?: PanchangDTO }) | PanchangPlusDTO;

async function loadPlus(path: string, signal: AbortSignal, explorer: boolean): Promise<PlusFeed> {
  async function fetchFeed(endpoint: string) {
    const response = await consumerFetch(endpoint, { signal, cache: 'no-store' });
    if (!response.ok) throw response.status;
    return response.json();
  }
  const result: PanchangDTO | PanchangPlusDTO = await fetchFeed(path);
  if ('instantUtc' in result) {
    if (!explorer || !result.feed) return result;
    const date = new Date(result.localDate + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + 1);
    const tomorrow: PanchangDTO = await fetchFeed(path + '&date=' + date.toISOString().slice(0, 10));
    if (tomorrow.profileId !== result.profileId) throw 503;
    return { ...result, tomorrow };
  }
  if (result.feed?.view !== 'travel') return result;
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

export function PanchangPlus({ locale, keepLocale = false, view, explorer = false }: {
  explorer?: boolean;
  locale: Locale;
  keepLocale?: boolean;
  view: View;
}) {
  const c = catalogue(locale);
  const [profiles, openProfiles] = useState(false);
  const [at, setAt] = useState(() => Date.now());
  const endpoint = useCallback(() => view === 'travel' || view === 'yogas'
    ? 'panchang-plus?view=' + view + '&lang=' + locale : 'panchang?shape=2&lang=' + locale, [view, locale]);
  const loader = useCallback((path: string, signal: AbortSignal) => loadPlus(path, signal, explorer), [explorer]);
  const live = usePlanningProfile<PlusFeed>(locale, endpoint, 'panchang-plus:' + (explorer ? 'explorer' : view), loader);
  const href = (path: string) => panchangHref(path, locale, keepLocale);
  useEffect(() => {
    const timer = window.setInterval(() => setAt(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);
  const data = live.data;
  const plus = data && !('instantUtc' in data) ? data.feed : null;
  const format = data && localizedDateTime(locale, {
    hour: 'numeric', minute: '2-digit', timeZone: data.timeZone,
  });
  return <main className="phone-shell plus plus-shell" lang={locale}>
    <header className="plus-header">
      <a href={href('/planning/panchang')} aria-label={c.panTitle}><GlyphIcon name="back" size={18} /></a>
      <h1>{explorer ? c.figHoraExplorer : view === 'travel' ? c.figTravelCheck : c[summary[view][0]]}</h1>
      <button type="button" className="plus-orb" aria-label={c.dsSwitch} onClick={() => openProfiles(true)} />
    </header>
    <div className="plus-content">
      {!explorer && <>
      <PlanningSegment active="panchang" plannerHref={href('/planning')}
        panchangHref={href('/planning/panchang')} locale={locale} />
      <nav className="plus-tabs" aria-label={c.panTitle}>
        {views.map(id => <a key={id} href={href('/planning/panchang/' + id)}
          aria-current={id === view ? 'page' : undefined}>{c[summary[id][0]]}</a>)}
      </nav>
      </>}
      <PlanningFeedState locale={locale} live={live} inlineSessionError />
      {live.status === 'empty' && live.active && <EmptyState title={c.panNoSchedule} />}
      {!explorer && data && format && <div className="plus-clock">
        <h2>{civilDate(locale, data.localDate, { dateStyle: 'full' })} · {data.city}</h2>
        <p>{c.panLiveNow.replace('{time}', format(at))}</p>
      </div>}
      {data && 'instantUtc' in data && (view === 'hora' || view === 'choghadiya') &&
        (explorer ? <HoraExplorer key={data.profileId} locale={locale} days={data.tomorrow ? [data, data.tomorrow] : [data]} />
          : <ScheduleTabs key={data.profileId} data={data} locale={locale} view={view} at={at} />)}
      {data && plus?.view === 'travel' && <>
        {plus.hasBirthTime ? <TravelWeek key={data.profileId} days={plus.days} locale={locale} timeZone={data.timeZone} />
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
            description={timeRangeFormatter(locale, data.timeZone)(yoga, 'always')} />)}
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
