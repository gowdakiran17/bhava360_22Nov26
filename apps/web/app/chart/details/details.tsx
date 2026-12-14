'use client';

import { useState } from 'react';
import { catalogue, chartDetailsCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, Card, GlyphIcon, SegmentedControl } from '@bhava360/ui';
import type { ChartDetailsDTO } from '../../../../api/src/consumer/chart-details';
import { GradePill, type Grade } from '../grade';
import { chartHref } from '../live-display';
import { ChartFeedStatus, ChartProfile, useChartFeed } from '../live-feed';
import { liveChartDetails, type ChartDetailsDisplay } from './display';
import '../chart.css';
import './details.css';

const tones = {
  Supportive: ['chartStrong', 'supportive'],
  Steady: ['steady', 'steady'],
  'Take care': ['takeCare', 'takeCare'],
} as const satisfies Record<string, readonly [Grade, keyof ReturnType<typeof catalogue>]>;

type Segment = 'interpretation' | 'details';
type Planet = ChartDetailsDisplay['planets'][number];

function Tone({ tone, locale }: { tone: Planet['tone']; locale: Locale }) {
  if (!tone) return null;
  const c = catalogue(locale);
  const [grade, label] = tones[tone];
  return <GradePill c={c} grade={grade} label={c[label]} />;
}

function PlanetCard({ planet, locale, view }: { planet: Planet; locale: Locale; view: Segment }) {
  const c = catalogue(locale);
  const copy = chartDetailsCatalogue(locale);
  const p = planet;
  const list = new Intl.ListFormat(locale);
  return <Card>
    <header className="details-planet-heading">
      <span className="chart-symbol" aria-hidden="true">{p.symbol}</span>
      <h3>{p.name}</h3>
      {view === 'details' && <Tone tone={p.tone} locale={locale} />}
    </header>
    {view === 'interpretation' ? <dl className="details-interpretation">
      <div><dt>{p.signLabel}</dt><dd>{p.signLine ?? c.chartReadingUnavailable}</dd></div>
      <div>
        <dt>{p.house === null ? c.chartHouse : p.houseLabel}</dt>
        <dd>{p.house === null ? c.chartAddBirthTime : p.houseLine ?? c.chartReadingUnavailable}</dd>
      </div>
    </dl> : <dl className="details-facts">
      <div><dt>{c.chartSign}</dt><dd>{p.signLabel}</dd></div>
      <div><dt>{c.chartHouse}</dt><dd>{p.houseLabel}</dd></div>
      <div><dt>{copy.planetStar}</dt><dd>{p.star}</dd></div>
      <div><dt>{c.chartWith}</dt><dd>{list.format(p.companions) || copy.none}</dd></div>
    </dl>}
    {view === 'details' && <p className="details-motion">{p.retrograde ? c.chartLiveRetrograde : copy.direct}</p>}
  </Card>;
}

function Houses({ houses, locale }: { houses: ChartDetailsDisplay['houses']; locale: Locale }) {
  const c = catalogue(locale);
  const copy = chartDetailsCatalogue(locale);
  const list = new Intl.ListFormat(locale);
  return <section>
    <h2 id="details-houses">{copy.houses}</h2>
    {!houses.length ? <div className="empty-state"><p>{c.chartAddBirthTime}</p></div> : <Card>
      <p className="details-scroll">{copy.tableScroll}</p>
      <div className="details-table" role="region" aria-labelledby="details-houses" tabIndex={0}>
        <table aria-labelledby="details-houses">
          <thead><tr>
            {[c.chartHouse, c.chartSign, c.chartRuler, copy.occupants, copy.aspects, copy.rulerStar].map(label =>
              <th key={label} scope="col">{label}</th>)}
          </tr></thead>
          <tbody>{houses.map(h => <tr key={h.number}>
            <th scope="row">
              {h.name}
              {h.tone && <div className="details-house-tone"><Tone tone={h.tone} locale={locale} /></div>}
            </th>
            <td>{h.sign}</td>
            <td>
              <strong>{h.ruler}</strong>
              <p>{h.rulerPlacement}</p>
              {h.line && <details><summary>{c.chartReading}</summary><p>{h.line}</p></details>}
            </td>
            <td>{list.format(h.occupants) || copy.none}</td>
            <td>{list.format(h.aspects) || copy.none}</td>
            <td>{h.star}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </Card>}
  </section>;
}

export function ChartDetails({ locale, preserveLocale = false, date }: {
  locale: Locale;
  preserveLocale?: boolean;
  date?: string;
}) {
  const c = catalogue(locale);
  const copy = chartDetailsCatalogue(locale);
  const [view, setView] = useState<Segment>('interpretation');
  const live = useChartFeed<ChartDetailsDTO, ChartDetailsDisplay | null>(
    'chart?' + new URLSearchParams({ view: 'details', lang: locale, ...(date && { date }) }),
    locale,
    liveChartDetails,
  );
  const display = live.data;
  const title = view === 'interpretation' ? copy.interpretationTitle : copy.detailsTitle;
  const href = (path: string) => chartHref(path, locale, preserveLocale, date);

  return <main className="phone-shell chart-feed details-shell" lang={locale}>
    <header className="details-header">
      <a href={href('/chart')} aria-label={c.dsBack}><GlyphIcon name="back" size={23} /></a>
      <h1>{title}</h1>
    </header>
    <ChartProfile className="details-profile" locale={locale} {...live} />
    <div className="chart-content">
      <SegmentedControl<Segment> label={c.navChart} value={view} onChange={setView}
        options={[{ key: 'interpretation', label: copy.interpretation }, { key: 'details', label: copy.details }]} />
      {!display && <ChartFeedStatus locale={locale} title={title} {...live} />}
      {display && <>
        {view === 'details' && <Houses houses={display.houses} locale={locale} />}
        <section>
          <h2>{copy.planets}</h2>
          <div className="details-planets">
            {display.planets.map(planet => <PlanetCard key={planet.key} planet={planet} view={view} locale={locale} />)}
          </div>
        </section>
      </>}
    </div>
    <BottomNav floating active="chart" label={c.navigation}
      labels={{ home: c.navHome, chart: c.navChart, planning: c.navPlanning, ask: c.navAsk, more: c.navMore }}
      hrefs={{ home: href('/'), chart: href('/chart'), planning: href('/planning'), ask: href('/ask'), more: href('/more') }} />
  </main>;
}
