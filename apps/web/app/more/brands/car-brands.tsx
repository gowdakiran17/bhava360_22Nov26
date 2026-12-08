'use client';

import { useEffect, useState, type ReactNode } from 'react';
import type { Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { carHouse, type CarBand, type CarHit, type CarPlanet, type CarReading, type CarRow, type CarSign } from '../../../../api/src/consumer/car-reading';
import { cells, ordinal } from '../../chart/model';
import './car-brands.css';

type Copy = ReturnType<typeof brandsCatalogue>;
type Text = (key: BrandsKey, fields?: Record<string, string | number>) => string;
const bands = ['supportive', 'steady', 'take_care'] as const;
const bandLabels = { supportive: 'brandsSupportive', steady: 'brandsSteady', take_care: 'brandsTakeCarePill' } as const;
const longLabels = { ...bandLabels, supportive: 'brandsV3BandSupportive', steady: 'brandsV3BandSteady' } as const;
const popular = new Set(['maruti', 'tata-motors', 'mahindra', 'hyundai', 'toyota', 'kia', 'honda', 'mg', 'suzuki', 'skoda']);
const toggleKey = 'car-brands-v3:view';
const area = (t: Text, n: number) => t(('brandsV3Area' + n) as BrandsKey);

export type CarViewRow = CarRow & { house?: number | null; hit?: CarHit | null; star?: string };
export type CarViewReading = Omit<CarReading, 'activation'> & {
  alias?: string | null;
  flavourText?: string;
  activation: Omit<NonNullable<CarReading['activation']>, 'planets'> & {
    lord?: { planet: CarPlanet; house: number; rules: readonly number[]; via: { planet: CarPlanet; rules: readonly number[] } | null };
    gateDetail?: { venus: { house: number }; fourthLord: { planet: CarPlanet; house: number }; near: CarPlanet | null };
    care?: readonly { planet: CarPlanet; house: number; why: string }[];
    planets: readonly { planet: CarPlanet; house: number; samePada?: boolean }[];
  } | null;
};

export function carText(copy: Copy): Text {
  return (key, fields = {}) => copy.text(key).replace(/\{(\w+)\}/g, (source, field: string) =>
    Object.hasOwn(fields, field) ? String(fields[field]) : source);
}

function Pill({ band, children }: { band: CarBand; children: ReactNode }) {
  return <span className="car-pill" data-band={band}>{children}</span>;
}

function RowGroup({ title, sub, count, entries, limit, row, t }: {
  title?: string; sub?: string; count?: boolean; entries: readonly CarViewRow[]; limit?: number;
  row: (row: CarViewRow) => ReactNode; t: Text;
}) {
  const [expanded, expand] = useState(false);
  const [focus, setFocus] = useState(false);
  if (!entries.length) return null;
  return <section>
    {title && <header className="car-section-header"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
      {count && <span>{entries.length}</span>}</header>}
    <div className="car-card car-rows">{entries.slice(0, expanded ? undefined : limit).map((entry, index) =>
      <div key={entry.slug} ref={index === limit && focus ? element => {
        if (element) {
          element.querySelector('a')?.focus();
          setFocus(false);
        }
      } : undefined}>{row(entry)}</div>)}</div>
    {limit !== undefined && !expanded && entries.length > limit &&
      <button className="car-ghost" type="button" onClick={() => { expand(true); setFocus(true); }}>
        {t('brandsV3ShowAll', { n: entries.length })}
      </button>}
  </section>;
}

export function CarList({ locale, name, rows, base, href, rising }: {
  locale: Locale; name: string; rows: readonly CarViewRow[]; base: string;
  href: (path: string) => string; rising?: CarSign | null;
}) {
  const copy = brandsCatalogue(locale);
  const t = carText(copy);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CarBand | 'all'>('all');
  const [byArea, setByArea] = useState(false);
  useEffect(() => { setByArea(localStorage.getItem(toggleKey) === 'area'); }, []);
  function chooseView(value: boolean) {
    setByArea(value);
    localStorage.setItem(toggleKey, value ? 'area' : 'result');
  }
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  const search = normalize(query);
  const sorted = [...rows].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const grouped = bands.map(band => sorted.filter(row => row.band === band));
  const hasBands = grouped.some(entries => entries.length);
  const filtered = sorted.filter(row => normalize(row.name).includes(search));
  const houses = Array.from({ length: 12 }, (_, index) => index + 1).map(house => {
    const entries = sorted.filter(row => row.house === house);
    return { house, entries, supportive: entries.filter(row => row.band === 'supportive').length };
  }).sort((a, b) => b.supportive - a.supportive || a.house - b.house);
  const houseTitle = (n: number) => t('brandsYourHouse', { n: ordinal(copy.common, n) });
  const row = ({ name, slug, band, house, hit, star }: CarViewRow) => {
    const subtitle = house ? t(hit === 'sign' ? 'brandsV3RowTouches' : 'brandsV3RowLights', {
      area: byArea && !search ? t('brandsV3ThisArea') : area(t, house),
    }) : '';
    const showStar = star && (!house || byArea && !search);
    return <a className="car-row" href={href(base + '/' + slug)}>
      <span><strong>{name}</strong><small>{subtitle}{showStar && subtitle && ' · '}{showStar && t('brandsV3StarWord', { star })}</small></span>
      {band && <Pill band={band}>{t(bandLabels[band])}</Pill>}
      <GlyphIcon name="chev" />
    </a>;
  };
  return <div className="car-list">
    <section className="car-hero">
      <div className="car-eyebrow">{t('brandsV3For', { name })}{rising && ' · ' + t('brandsV3Rising', { sign: copy.common[`chart${rising}`] })}</div>
      <h2>{t('brandsV3ListTitle')}</h2><p>{t(hasBands ? 'brandsV3ListLead' : 'brandsV3NoTimeList')}</p>
      {hasBands && <div className="car-pills">{bands.map((band, index) => grouped[index].length > 0 &&
        <Pill key={band} band={band}>{grouped[index].length} {t(bandLabels[band])}</Pill>)}</div>}
    </section>
    {!hasBands && <a className="car-add-time" href={href('/more/me/family')}>{t('brandsAddTimeButton')}</a>}
    <label className="car-search">
      <GlyphIcon name="search" size={19} />
      <input type="search" maxLength={50} value={query} onChange={event => setQuery(event.target.value)}
        aria-label={t('brandsSearch')} placeholder={t('brandsSearch')} />
    </label>
    {hasBands && !search && <>
      <div className="car-filters car-segment">
        <button type="button" aria-pressed={!byArea} onClick={() => chooseView(false)}>{t('brandsV3ByResult')}</button>
        <button type="button" aria-pressed={byArea} onClick={() => chooseView(true)}>{t('brandsV3ByArea')}</button>
      </div>
      {!byArea && <div className="car-filters">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{t('brandsAll')} {rows.length}</button>
        {bands.map((band, index) => grouped[index].length > 0 && <button key={band} type="button"
          aria-pressed={filter === band} onClick={() => setFilter(band)}>{t(bandLabels[band])}</button>)}
      </div>}
    </>}
    <div className="car-results" aria-live="polite">
      {!filtered.length ? <div className="car-card">
        <strong>{t('brandsV3Unknown', { q: query.trim() })}</strong><p>{t('brandsV3UnknownBody')}</p>
        <button className="car-ghost" type="button" onClick={() => { setQuery(''); setFilter('all'); }}>{t('brandsV3SeeAll', { n: rows.length })}</button>
      </div> : search || !hasBands ? <RowGroup entries={filtered} row={row} t={t} />
        : byArea ? houses.map(({ house, entries }) => <RowGroup key={house}
          title={area(t, house)} sub={houseTitle(house)} count entries={entries} limit={3} row={row} t={t} />)
        : <>
          {filter === 'all' && <RowGroup title={t('brandsV3Popular')} sub={t('brandsV3PopularSub')}
            entries={grouped.flat().filter(entry => popular.has(entry.slug))} row={row} t={t} />}
          {bands.map((band, index) => (filter === 'all' || filter === band) && <RowGroup key={band}
            title={t(band === 'supportive' ? longLabels[band] : bandLabels[band])} sub={band === 'take_care' ? t('brandsV3CareSub') : undefined}
            count entries={grouped[index]} limit={filter === 'all' ? 4 - index : undefined} row={row} t={t} />)}
        </>}
    </div>
    <footer className="car-note">{t('brandsV3ListFooter')}</footer>
  </div>;
}

function CarKundali({ activation, name, person, lord, lordHouse, copy, t }: {
  activation: NonNullable<CarViewReading['activation']>; name: string; person: string;
  lord: string; lordHouse: number; copy: Copy; t: Text;
}) {
  const { chart, house } = activation;
  const { common: c } = copy;
  return <>
    <div className="car-chart" role="group" aria-label={t('brandsV3ChartTitle')}>
      {cells.map(({ sign, row, col }) => {
        const n = carHouse(sign, chart.lagna);
        const markers = [n === house && t('brandsV3LegendLit', { name }),
          n === lordHouse && t('brandsV3LegendLord', { lord }), n === 1 && t('brandsV3LegendLg')].filter(Boolean);
        return <div key={sign} className="car-cell" role="group"
          aria-label={[t('brandsYourHouse', { n: ordinal(c, n) }) + ' · ' + c[`chart${sign}`], ...markers].join(', ')}
          data-activated={n === house} data-lord={n === lordHouse} data-lagna={n === 1}
          style={{ gridRow: row, gridColumn: col }}>
          <span className="car-cell-label">{c[`chartShort${sign}`]} {n === 1 && <b>· {t('brandsLagna')}</b>} <small>{n}</small></span>
          <span className="car-cell-planets">{chart.placements.filter(p => p.sign === sign)
            .map(({ planet }) => c[`chartAbbr${planet}`]).join(' ')}</span>
          {n === house && <GlyphIcon name="car" size={15} />}
        </div>;
      })}
      <div className="car-chart-center"><strong>{person}</strong>
        <span>{t('brandsV3Rising', { sign: c[`chart${chart.lagna}`] })}</span><span>{t('brandsV3ChartCenter')}</span></div>
    </div>
    <div className="car-legend"><span><GlyphIcon name="car" size={14} /> {t('brandsV3LegendLit', { name })}</span>
      <span><i /> {t('brandsV3LegendLord', { lord })}</span><span><b>{t('brandsLagna')}</b> {t('brandsV3LegendLg')}</span></div>
  </>;
}

const whereKeys = { lagna: 'Lagna', same_pada_cusp: 'Cusp', cusp: 'Cusp', planet: 'Planet', sign: 'Sign' } as const;

export function CarDetail({ reading, person, locale, href, sample, ruleChain }: {
  reading: CarViewReading; person: string; locale: Locale; href: (path: string) => string;
  sample?: boolean; ruleChain?: readonly string[];
}) {
  const copy = brandsCatalogue(locale);
  const { common: c } = copy;
  const t = carText(copy);
  const { name, sound, star, pada, sign, activation } = reading;
  const lord = c[`chart${reading.lord}`];
  const ord = (house: number) => ordinal(c, house);
  const houseTitle = (house: number) => t('brandsYourHouse', { n: ord(house) });
  const lordPlacement = activation?.chart.placements.find(p => p.planet === reading.lord);
  const lordHouse = activation?.lord?.house ?? (activation && lordPlacement ? carHouse(lordPlacement.sign, activation.chart.lagna) : 0);
  const rules = activation?.lord?.via?.rules ?? activation?.lordHouses ?? [];
  const via = activation?.lord?.via?.planet;
  const rulesClause = rules.length ? t(via ? 'brandsV3Via' : 'brandsV3Rules', {
    list: new Intl.ListFormat(locale).format(rules.map(houseTitle)), via: via ? c[`chart${via}`] : '',
  }) : '';
  const house = activation?.house ?? 0;
  const care = activation?.care?.[0];
  const fields = { name, sound, star, lord, n: ord(house), sign: c[`chart${sign}`],
    planet: activation?.planets[0] ? c[`chart${activation.planets[0].planet}`] : lord };
  const flavour = reading.flavourText ?? star;
  const step = (label: BrandsKey, title: string, body: string) => <li>
    <span className="car-eyebrow">{t(label)}</span><strong>{title}</strong><p>{body}</p>
  </li>;
  const gate = activation?.gateDetail;
  const meaning = (n: number, body: string) => <div className="car-meaning" key={n + body}>
    <b>{n}</b><div><strong>{area(t, n)}</strong><p>{body}</p></div>
  </div>;
  return <article className="car-detail">
    <section className="car-hero">
      <div className="car-hero-meta">{activation
        ? <><Pill band={activation.band}>{t(longLabels[activation.band])}</Pill><span>{t('brandsV3For', { name: person })}</span></>
        : <span className="car-time-prompt">{t('brandsV3NoTimePill')}</span>}</div>
      <h2>{activation ? t(activation.hit === 'sign' && !care ? 'brandsV3HeadSign'
        : (care ? `brandsV3HeadCare.${house}` : `brandsV3Head.${house}`) as BrandsKey, { name, area: area(t, house) })
        : t('brandsV3NoTimeHead', fields)}</h2>
      <p>{activation ? t('brandsV3Lead', { ...fields, where: t(`brandsV3Where${whereKeys[activation.hit]}`, fields), areas: area(t, house) })
        : t('brandsV3NoTimeLead', fields)}{care && ' ' + t('brandsV3LeadCare', { planet: c[`chart${care.planet}`] })}</p>
      {activation && <><div className="car-chain">{[name, '“' + sound + '”', star, houseTitle(house)].map((chip, index) =>
        <span key={index}><b>{chip}</b>{index < 3 && ' → '}</span>)}</div>
        {lordHouse > 0 && <div className="car-guide"><i /> {t('brandsV3Guide', { star, lord, n: ord(lordHouse) })}</div>}</>}
    </section>
    <section>
      {activation && <header className="car-section-header"><div><h2>{t('brandsV3LinkTitle', { name })}</h2><p>{t('brandsV3LinkSub')}</p></div></header>}
      <ol className="car-card car-steps">
        {step('brandsV3StepName', t('brandsV3StepNameTitle', fields), reading.alias
          ? t('brandsV3StepAlias', { ...fields, alias: reading.alias }) : t('brandsV3StepNameBody'))}
        {step('brandsV3StepStar', t('brandsV3StepStarTitle', { star, ord: ord(pada), pada }), t('brandsV3StepStarBody', { star, flavour }))}
        {activation ? step('brandsV3StepWhere', houseTitle(house), t(`brandsV3Land${whereKeys[activation.hit]}`, fields))
          : step('brandsV3StepWhere', t('brandsV3NoTimeStep3'), t('brandsV3NoTimeStep3Body'))}
        {activation && lordHouse > 0 && step('brandsV3StepGuide', t('brandsV3StepGuideTitle', { lord, n: ord(lordHouse) }),
          t('brandsV3StepGuideBody', { star, lord, n: ord(lordHouse), rules: rulesClause, areas: area(t, lordHouse) }))}
      </ol>
    </section>
    {activation ? <>
      <section><h2>{t('brandsV3ChartTitle')}</h2><div className="car-card">
        <CarKundali activation={activation} person={person} name={name} lord={lord} lordHouse={lordHouse} copy={copy} t={t} />
        {meaning(house, t('brandsV3MeaningMain', { name }))}
        {lordHouse > 0 && meaning(lordHouse, t('brandsV3MeaningLord', { lord, star }))}
        {activation.planets.filter((p, index, all) => p.house !== house && p.house !== lordHouse &&
          all.findIndex(other => other.house === p.house) === index).slice(0, 2).map(p =>
          meaning(p.house, t('brandsV3MeaningPlanet', { planet: c[`chart${p.planet}`], star })))}
      </div></section>
      <section><h2>{t('brandsV3GateTitle')}</h2><div className="car-card">
        <p>{t('brandsV3GateLead')}</p>
        <ul className="car-checks">
          <li data-pass={activation.gate === 'comfortable'}>{t(activation.gate === 'comfortable' ? 'brandsV3GateVenusOk' : 'brandsV3GateVenusSoft', { n: ord(activation.venusHouse) })}</li>
          {gate && <li data-pass="true">{t(gate.fourthLord.house === activation.venusHouse ? 'brandsV3Gate4Same' : 'brandsV3Gate4Other', {
            planet: c[`chart${gate.fourthLord.planet}`], n: houseTitle(gate.fourthLord.house).replace(/^Your /, ''),
          })}</li>}
          <li data-pass={!gate?.near}>{gate?.near ? t('brandsV3GateNear', { planet: c[`chart${gate.near}`] }) : t('brandsV3GateClear')}</li>
        </ul>
        <Pill band={{ comfortable: 'supportive', steady: 'steady', gentle: 'take_care' }[activation.gate] as CarBand}>
          {t(({ comfortable: 'brandsV3GateResultComfortable', steady: 'brandsV3GateResultSteady', gentle: 'brandsV3GateResultGentle' } as const)[activation.gate])}
        </Pill>
      </div></section>
      <section className="car-card"><h3 className="car-eyebrow">{t('brandsV3InStar', { star })}</h3>
        {activation.planets.length ? activation.planets.map(p => <p key={p.planet}>{t('brandsV3PlanetLine', {
          planet: p.samePada ? t('brandsV3SameQuarter', { planet: c[`chart${p.planet}`] }) : c[`chart${p.planet}`], n: ord(p.house),
        })}</p>) : <p>{t('brandsV3None', fields)}</p>}
      </section>
      <section><h2>{t('brandsV3MayBring', { name })}</h2><div className="car-card">
        <div className="car-bring"><strong>{area(t, house)}</strong><p>{t('brandsGeneralBring', { areas: area(t, house) })}</p></div>
        <div className="car-bring"><strong>{flavour}</strong><p>{t('brandsV3StepStarBody', { star, flavour })}</p></div>
        {lordHouse > 0 && <div className="car-bring"><strong>{area(t, lordHouse)}</strong><p>{t('brandsGeneralBring', { areas: area(t, lordHouse) })}</p></div>}
        <p className="car-timing">{t('brandsV3Timing')}</p>
      </div></section>
      {care && activation.band === 'take_care' && <section className="car-card car-care">
        <h2>{t('brandsV3CareTitle')}</h2><p>{t('brandsV3CareLine', {
          planet: c[`chart${care.planet}`], n: ord(care.house), careLine: t('brandsCareAreas', { areas: area(t, care.house) }),
        })}</p><p>{t('brandsV3CareKeep', { name })}</p>
      </section>}
      <a className="car-planner" href={href('/planning/dates/results?activity=vehicle-purchase')}>{t('brandsV3Planner')}</a>
      <details className="car-card car-how"><summary>{t('brandsV3How')}</summary>
        <ol>{([1, 2, 3, 4] as const).map(n => <li key={n}>{t(`brandsV3How${n}`)}</li>)}</ol>
        <p>{t('brandsV3HowNote')}</p>
      </details>
    </> : <a className="car-add-time" href={href('/more/me/family')}>{t('brandsAddTimeButton')}</a>}
    {sample && ruleChain && <details className="car-card car-rules">
      <summary>{t('brandsHowWorked')} <span>{t('brandsAdminOnly')}</span></summary>
      <ul>{ruleChain.map(rule => <li key={rule}>{rule}</li>)}</ul>
    </details>}
    <aside className="car-safety"><strong>{t('brandsV3SafetyTitle')}</strong><p>{t('brandsV3SafetyBody')}</p></aside>
    {sample && <p className="car-note">{t('brandsCarSample')}</p>}
  </article>;
}

export function CarLoadState({ locale, retry }: { locale: Locale; retry?: () => void }) {
  const t = carText(brandsCatalogue(locale));
  return retry ? <div className="car-card car-error" role="alert">
    <strong>{t('brandsV3Error')}</strong><p>{t('brandsV3ErrorBody')}</p>
    <button type="button" className="car-planner" onClick={retry}>{t('brandsV3Retry')}</button>
  </div> : <div className="car-loading" role="status" aria-label={t('brandsV3Loading')}>
    {[0, 1, 2].map(index => <div className="car-card" key={index}><i /><i /><i /><i /></div>)}
  </div>;
}
