'use client';

import type { ReactNode } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import type { ChartAreasDTO } from '../../../../api/src/consumer/chart-areas';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { chartDate } from '../live-display';
import { areas, type Area } from './sample';
import './tokens.css';
import './areas.css';

const root = '/chart/areas';
const ids = Object.keys(areas) as Area[];
type Copy = ReturnType<typeof catalogue>;

function Orb() {
  return <span className="areas-orb" aria-hidden="true"></span>;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="areas-section"><h2>{title}</h2>{children}</section>;
}

const areaKeys: Record<Area, string> = {
  work: 'career', money: 'money', love: 'love-marriage',
  health: 'health', family: 'family-home', study: 'learning',
};

function AreaReading({ c, area, askHref, chartHref, data, locale }: {
  c: Copy; area: Area; askHref: string; chartHref: string; data: ChartAreasDTO; locale: Locale;
}) {
  const reading = data.feed?.areas.find(row => row.area === areaKeys[area]);
  const periodLines = new Map<'today' | 'week' | 'month', string>();
  for (const key of ['today', 'week', 'month'] as const) {
    const scope = reading?.[key];
    const used = new Set(periodLines.values());
    const line = [...(scope?.support ?? []), ...(scope?.watch ?? [])].find(value => !used.has(value));
    if (line) periodLines.set(key, line);
  }
  const monthStart = data.localDate.slice(0, 7);
  const dates = data.feed?.changes.filter(change => change.day.startsWith(monthStart)) ?? [];
  const detail = reading?.month.support[1] ?? reading?.month.watch[0];
  const month = chartDate(locale, data.timeZone, data.localDate, { month: 'long', year: 'numeric' });
  return <>
    <section className="areas-card areas-hero">
      <p className="areas-kicker">{c[`areas${areas[area]}`]} · {month}</p>
      <h2>{periodLines.get('month') ?? c.chartNoAreaReading}</h2>
    </section>
    {detail && ![...periodLines.values()].includes(detail) && <section className="areas-ai">
      <h2 className="areas-kicker">{c.chartLiveReading}</h2>
      <p>{detail}</p>
    </section>}
    {area === 'work' && <Section title={c.figWorkChart}>
      <p>{c.comingSoon}</p>
      <a href={chartHref}>{c.figOpenChart}</a>
    </Section>}
    {(periodLines.has('today') || periodLines.has('week')) && <Section title={c.areasShapes}>
      <ul className="areas-card areas-list areas-shapes">
        {([['today', c.today], ['week', c.chartThisWeek], ['month', c.chartThisMonth]] as const)
          .filter(([key]) => key !== 'month' && periodLines.has(key))
          .map(([key, label]) => <li className="areas-row" key={key}>
            <span className="areas-icon" data-area={area}><GlyphIcon name={area} size={19} /></span>
            <div><strong>{label}</strong><small>{periodLines.get(key)}</small></div>
          </li>)}
      </ul>
    </Section>}
    <Section title={c.areasTimeline}>
      <ul className="areas-card areas-list">
        {data.feed?.changes.length ? data.feed.changes.map(({ lord, startUtc }) =>
          <li className="areas-row" key={startUtc + lord}><time dateTime={startUtc}>
            {chartDate(locale, data.timeZone, startUtc, { day: 'numeric', month: 'short', year: 'numeric' })}
          </time><strong>{lord ?? c.chartPeriod}</strong></li>)
          : <li className="areas-row">{c.chartNoDates}</li>}
      </ul>
    </Section>
    <Section title={area === 'work' ? c.figWorkDates : c.areasDates}>
      <ul className="areas-card areas-list">
        {dates.length ? dates.map(({ day, lord }) => <li className="areas-row areas-date" key={day + lord}>
          <time dateTime={day}><b>{chartDate(locale, data.timeZone, day, { day: 'numeric' })}</b>
            <small>{chartDate(locale, data.timeZone, day, { weekday: 'short' })}</small></time>
          <div><strong>{lord ?? c.chartPeriod}</strong><small>{c.chartPeriod}</small></div>
        </li>) : <li className="areas-row">{c.chartNoDates}</li>}
      </ul>
    </Section>
    <Section title={area === 'work' ? c.figThingsHelp : c.areasTry}>
      <ul className="areas-note areas-tries">
        {(reading?.month.watch.length ? reading.month.watch : [c.chartNoAreaReading])
          .map(line => <li key={line}>{line}</li>)}
      </ul>
      {area === 'money' && <p className="areas-disclaimer">{c.areasMoneyNote}</p>}
    </Section>
    <Section title={c.areasAsk}>
      <ul className="areas-chips"><li><a href={askHref}><GlyphIcon name="chat" size={14} />{c.navAsk}</a></li></ul>
    </Section>
    {([[c.chartWestern, data.feed?.western], [c.chartNumerology, data.feed?.numerology]] as const)
      .map(([label, lines]) => <Section key={label} title={label}>
        <ul className="areas-note areas-tries">
          {(lines?.length ? lines : [lines === null ? c.chartReadingDisabled : c.chartNoAreaReading])
            .map(line => <li key={line}>{line}</li>)}
        </ul>
      </Section>)}
  </>;
}

export function LifeAreas({ locale, preserveLocale = false, area }: {
  locale: Locale;
  preserveLocale?: boolean;
  area?: Area;
}) {
  const c = catalogue(locale);
  const live = useChartFeed<ChartAreasDTO>('transits?view=areas', locale);
  const href = (path: string) => preserveLocale ? `${path}?lang=${locale}` : path;
  return (
    <main className="phone-shell areas-shell" lang={locale}>
      <header className="areas-header">
        <a href={href(area ? root : '/chart')} aria-label={c.areasBack}><GlyphIcon name="back" size={22} /></a>
        <h1>{area ? c[`areas${areas[area]}`] : c.areasTitle}</h1>
        <Orb />
      </header>
      <ChartProfile className="areas-sample" locale={locale} {...live} />
      <div className="areas-content">
        {area ? (live.data?.feed ? <AreaReading c={c} area={area} askHref={href('/ask')} chartHref={href('/chart')} data={live.data} locale={locale} />
          : <ChartFeedStatus locale={locale} title={c[`areas${areas[area]}`]} {...live} />) : <>
          {live.data?.feed ? <section className="areas-card areas-hero">
            <p className="areas-kicker">{chartDate(locale, live.data.timeZone, live.data.localDate, { month: 'long', year: 'numeric' })}</p>
            <h2>{c.chartAreasOutlook}</h2>
            <p>{c.figLifeIntro}</p>
          </section> : <ChartFeedStatus locale={locale} title={c.areasTitle} {...live} />}
          <ul className="areas-grid">
            {ids.map(id => {
              const month = live.data?.feed?.areas.find(row => row.area === areaKeys[id])?.month;
              const summary = month?.support[0] ?? month?.watch[0];
              return <li key={id}><a href={href(`${root}/${id}`)} data-area={id}>
                <span className="areas-icon"><GlyphIcon name={id} size={22} /></span>
                <strong>{id === 'study' ? c.figInnerLife : c[`areas${areas[id]}`]}</strong>
                <small>{summary ?? c.comingSoon}</small>
              </a></li>;
            })}
          </ul>
        </>}
        <footer>{c.chartLiveFooter}</footer>
      </div>
      <BottomNav floating active="chart" label={c.navigation}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      />
    </main>
  );
}
