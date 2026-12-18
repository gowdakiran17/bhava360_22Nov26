'use client';

import { useState } from 'react';
import { catalogue, chartDetailsCatalogue, chartToolsCatalogue, type Locale } from '@bhava360/i18n';
import { BottomNav, Card, GlyphIcon, SegmentedControl, Sheet } from '@bhava360/ui';
import type { ChartDetailsDTO } from '../../../../api/src/consumer/chart-details';
import { GradePill, type Grade } from '../grade';
import { houseLabel, ordinal, type HouseNumber } from '../model';
import { ToolShell } from '../tools/screens';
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

export function ChartDetails({ locale, preserveLocale = false, date, legacy = true }: {
  locale: Locale;
  preserveLocale?: boolean;
  date?: string;
  legacy?: boolean;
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

  if (!legacy) return <HousesView locale={locale} preserveLocale={preserveLocale} date={date} live={live} />;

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


function HousesView({ locale, preserveLocale, date, live }: {
  locale: Locale; preserveLocale: boolean; date?: string;
  live: ReturnType<typeof useChartFeed<ChartDetailsDTO, ChartDetailsDisplay | null>>;
}) {
  const c = catalogue(locale);
  const t = chartToolsCatalogue(locale);
  const copy = chartDetailsCatalogue(locale);
  const list = new Intl.ListFormat(locale);
  const [selection, select] = useState<{ profile: string | null; house: number }>();
  const houses = live.data?.houses;
  const selected = selection?.profile === live.active ? houses?.find(h => h.number === selection?.house) : undefined;
  const open = (house: number) => select({ profile: live.active, house });
  const title = t.housesTitle;
  return <ToolShell locale={locale} preserveLocale={preserveLocale} date={date} title={title}
    profile={<ChartProfile className="chart-tool-profile" locale={locale} {...live} />}>
    {!houses ? <ChartFeedStatus locale={locale} title={title} {...live} /> : houses.length ? <>
      <Card><div className="details-table details-house-table">
        <table aria-label={title}>
          <thead><tr>{[c.chartHouse, c.chartSign, t.lordIn, c.moreLanePlanets].map(label =>
            <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{houses.map(h => <tr key={h.number}>
            <th scope="row"><button className="chart-link" type="button" onClick={() => open(h.number)}>{ordinal(c, h.number)}</button></th>
            <td>{h.sign}</td><td>{h.rulerHouse ? ordinal(c, h.rulerHouse) : '—'}</td>
            <td>{list.format(h.occupants) || '—'}</td>
          </tr>)}</tbody>
        </table>
      </div></Card>
      <button className="chart-link" type="button" onClick={() => open(10)}>{t.openHouse.replace('{house}', houseLabel(c, 10))}</button>
    </> : <Card><a href={chartHref('/more/me/family', locale, preserveLocale)}>{c.chartAddBirthTime}</a></Card>}
    <Sheet open={Boolean(selected)} onClose={() => select(undefined)} closeLabel={c.closeSheet}
      title={selected ? selected.name + ' · ' + (selected.number === 10 ? t.workTheme : c[`chartHouseTheme${selected.number as HouseNumber}`].toLocaleLowerCase(locale)) : title}>
      {selected && <>
        <p>{selected.number === 10 ? t.workHouseIntro : c[`chartHouseTheme${selected.number as HouseNumber}`]}</p>
        <dl className="details-facts">
          <div><dt>{c.chartSign}</dt><dd>{selected.sign}</dd></div>
          <div><dt>{t.lord}</dt><dd>{selected.rulerHouse ? t.lordPlacement.replace('{planet}', selected.ruler)
            .replace('{house}', ordinal(c, selected.rulerHouse)) : selected.ruler}</dd></div>
          <div><dt>{t.planetsHere}</dt><dd>{list.format(selected.occupants) || copy.none}</dd></div>
          <div><dt>{copy.aspects}</dt><dd>{list.format(selected.aspects) || copy.none}</dd></div>
        </dl>
        <Card><h3>{c.askForYou}</h3><p>{selected.line ?? c.chartReadingUnavailable}</p></Card>
      </>}
    </Sheet>
  </ToolShell>;
}
