import { useCallback } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { AIBadge, Card } from '@bhava360/ui';
import type { HomeDTO } from '../../../api/src/consumer/home';
import { civilDate, PlanningFeedState, usePlanningProfile } from '../planning/live-profile';

export type HomePeriod = 'week' | 'month';

export function PeriodView({ period, locale, onSelect }: {
  period: HomePeriod;
  locale: Locale;
  onSelect: (period?: HomePeriod) => void;
}) {
  const c = catalogue(locale);
  const path = useCallback(() => 'home?' + new URLSearchParams({ period, lang: locale }), [period, locale]);
  const live = usePlanningProfile<HomeDTO>(locale, path, 'home-period:' + period);
  const { data } = live;
  const feed = data?.feed;
  const tones = { Supportive: c.supportive, Steady: c.steady, 'Take care': c.takeCare } as const;
  const date = (value: string) => civilDate(locale, value, { day: 'numeric', month: 'short', weekday: 'short' });
  const days = period === 'month' ? feed?.month?.days : feed?.strip;
  const highlights = new Map(feed?.highlights.map(item => [item.date, item.text]));
  const missing = <p>{c.homeV15Unavailable}</p>;
  return <>
    <div className="plus-switch" role="group" aria-label={c.navigation}>
      <button type="button" onClick={() => onSelect()}>{c.today}</button>
      <button type="button" aria-pressed={period === 'week'} onClick={() => onSelect('week')}>{c.homeTabWeek}</button>
      <button type="button" aria-pressed={period === 'month'} onClick={() => onSelect('month')}>{c.homeTabMonth}</button>
    </div>
    <PlanningFeedState locale={locale} live={live} />
    {data && <>
      {days?.length ? <div className="today-week-strip home-period-strip">{days.map(day => <a key={day.date}
        href={'/planning/panchang?' + new URLSearchParams({ date: day.date, lang: locale })}
        aria-label={[date(day.date), day.tone && tones[day.tone]].filter(Boolean).join(' · ')}>
        <small>{civilDate(locale, day.date, { weekday: 'short' })}</small>
        <b>{civilDate(locale, day.date, { day: 'numeric' })}</b>
        {day.tone && <i className="today-dot" data-tone={day.tone} />}
      </a>)}</div> : missing}
      <Card>
        <h3>{period === 'month' ? civilDate(locale, data.localDate, { month: 'long', year: 'numeric' })
          : date(data.start) + ' – ' + date(data.end)}</h3>
        {feed?.headline && <p>{feed.headline}</p>}
        {feed?.aiLine ? <p><AIBadge label={c.aiBadge} /> {feed.aiLine}</p>
          : feed?.reading ? <p>{feed.reading}</p> : missing}
      </Card>
      <section>
        <h3>{c.homeV13KeyDate}</h3>
        {period === 'week' && feed?.strip.length ? <ul className="today-windows">
          {feed.strip.map(day => <li key={day.date}><strong>{date(day.date)}</strong>
            {highlights.has(day.date) && <span>{highlights.get(day.date)}</span>}
            {day.tone && <span>{tones[day.tone]}</span>}</li>)}
        </ul> : feed?.highlights.length ? <ul className="today-windows">
          {feed.highlights.map(row => <li key={row.date}><strong>{date(row.date)}</strong><span>{row.text}</span></li>)}
        </ul> : missing}
      </section>
      <section><h3>{c.homeV13ComingUp}</h3>{feed?.goGentlyDay?.text ? <p>{feed.goGentlyDay.text}</p> : <p>{c.homeV15NoUpcoming}</p>}</section>
      {feed?.addBirthTime && <a href={'/more/me/family?lang=' + locale}>{c.homeV13AddTime}</a>}
    </>}
  </>;
}
