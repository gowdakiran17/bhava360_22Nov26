'use client';

import { catalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, GlyphIcon } from '@bhava360/ui';
import { GradePill } from '../grade';
import { chartHref } from '../live-display';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { ordinal } from '../model';
import { ToolShell } from '../tools/screens';
import './planets.css';

const grades = { Supportive: 'chartStrong', Steady: 'steady', 'Take care': 'takeCare' } as const;

export function Planets({ locale, preserveLocale = false, date }: {
  locale: Locale; preserveLocale?: boolean; date?: string;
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
  const [selected, select] = useState<{ key: string; profile: string | null }>();
  const planet = selected?.profile === live.active ? live.data?.planets.find(p => p.key === selected?.key) : undefined;
  const title = c.moreLanePlanets;
  return <ToolShell locale={locale} preserveLocale={preserveLocale} date={date} title={title} back="/chart"
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}>
    {!live.data ? <ChartFeedStatus locale={locale} title={title} {...live} />
      : <Card><ul className="chart-tool-list">
        {live.data.planets.map(p => <li key={p.key}>
          <button type="button" className="planets-open" aria-haspopup="dialog" onClick={() => select({ key: p.key, profile: live.active })}>
            <span>
              <strong>{[p.name, p.signLabel, p.house && ordinal(c, p.house)].filter(Boolean).join(' · ')}</strong>
              <small>{[p.houseLine ?? p.signLine ?? c.comingSoon, p.star, p.retrograde && c.chartLiveRetrograde].filter(Boolean).join(' · ')}</small>
            </span>
            {p.tone && <GradePill c={c} grade={grades[p.tone]} label={p.tone === 'Take care' ? t.modest : undefined} />}
            <GlyphIcon name="chev" size={16} />
          </button>
        </li>)}
      </ul></Card>}
    {live.data && !live.data.houses.length && <a className="chart-link"
      href={chartHref('/more/me/family', locale, preserveLocale)}>{c.chartAddBirthTime}</a>}
    <Sheet open={Boolean(planet)} title={planet?.name ?? title} onClose={() => select(undefined)} closeLabel={c.closeSheet}>
      {planet && <>
        <div className="chart-chips">
          {planet.dignity && <span className="chip">{t[planet.dignity]}</span>}
          {planet.house && <span className="chip">{planet.houseLabel}</span>}
          <span className="chip">{planet.signLabel}</span>
        </div>
        <p>{planet.houseLine ?? planet.signLine ?? c.comingSoon}</p>
        <dl className="planet-detail-facts">
          {!!live.data?.houses.length && <div><dt>{t.rules}</dt><dd>{new Intl.ListFormat(locale)
            .format(live.data.houses.filter(h => h.ruler === planet.name).map(h => h.name)) || '—'}</dd></div>}
          <div><dt>{t.star}</dt><dd>{planet.star}</dd></div>
          <div><dt>{c.mePeriod}</dt><dd>{planet.periodLabel ?? c.comingSoon}</dd></div>
        </dl>
        {planet.periodLabel && <a className="chart-link" href={chartHref('/chart/dasha/period', locale, preserveLocale, date)}>
          {t.seePeriod.replace('{planet}', planet.name)}
        </a>}
      </>}
    </Sheet>
  </ToolShell>;
}
