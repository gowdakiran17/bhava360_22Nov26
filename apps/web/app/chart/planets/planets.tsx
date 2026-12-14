'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import { GradePill } from '../grade';
import { chartHref } from '../live-display';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import type { ChartDTO } from '../../../../api/src/consumer/chart';
import { livePlanets } from './display';
import '../chart.css';
import './planets.css';

export function Planets({ locale, preserveLocale = false, date }: {
  locale: Locale;
  preserveLocale?: boolean;
  date?: string;
}) {
  const c = catalogue(locale);
  const live = useChartFeed<ChartDTO, ReturnType<typeof livePlanets>>(
    'chart?' + new URLSearchParams({ lang: locale, ...(date && { date }) }),
    locale,
    livePlanets,
  );
  const href = (path: string) => chartHref(path, locale, preserveLocale);
  const title = c.chartPlanetTableTitle;
  return (
    <main className="phone-shell chart-feed planets-shell" lang={locale}>
      <header className="planets-header">
        <a href={href('/chart')} aria-label={c.navChart}><GlyphIcon name="back" size={23} /></a>
        <h1>{title}</h1>
      </header>
      <ChartProfile className="planets-profile" locale={locale} {...live} />
      <div className="chart-content">
        {!live.data?.length && (
          <ChartFeedStatus locale={locale} title={title} {...live}
            emptyLabel={live.active ? c.chartPlanetEmpty : undefined} />
        )}
        {!!live.data?.length && (
          <section className="planet-list planets-list" aria-label={title}>
            {live.data.map(p => (
              <article key={p.key}>
                <b className="chart-symbol" aria-hidden="true">{c[`chartAbbr${p.key}`]}</b>
                <div>
                  <header className="planets-row-heading">
                    <h2><span className="planets-sr">{c.chartPlanetName} </span>{p.name}</h2>
                    {p.tone && <GradePill c={c} grade={p.tone.grade} label={p.tone.label} />}
                  </header>
                  <dl>
                    <div><dt>{c.chartPlanetSign}</dt><dd>{p.sign}</dd></div>
                    <div><dt>{c.chartPlanetHouse}</dt><dd>{p.house}</dd></div>
                    {p.nakshatra && <div><dt>{c.chartPlanetNakshatra}</dt><dd>{p.nakshatra}</dd></div>}
                    <div><dt>{c.chartPlanetPada}</dt><dd>{p.pada}</dd></div>
                    {p.degree && <div><dt>{c.chartPlanetDegree}</dt><dd>{p.degree}</dd></div>}
                  </dl>
                  {p.retrograde && <small>{c.chartPlanetRetrograde}</small>}
                  {p.tone && <p>{c[p.tone.note]}</p>}
                  {p.reading && <p>{p.reading}</p>}
                </div>
              </article>
            ))}
          </section>
        )}
        {!!live.data?.length && (
          <a className="chart-link" href={href('/chart/details')}>
            {c.chartPlanetReading}<GlyphIcon name="chev" size={16} />
          </a>
        )}
      </div>
      <BottomNav floating active="chart" label={c.navigation}
        labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
        hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />
    </main>
  );
}
