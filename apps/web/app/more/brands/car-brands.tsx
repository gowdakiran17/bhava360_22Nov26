'use client';
import { catalogue } from '@bhava360/i18n';


import { useLayoutEffect, useState, type ReactNode } from 'react';
import type { Locale } from '@bhava360/i18n';
import { GlyphIcon, Icon } from '@bhava360/ui';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { carHouse, type CarBand, type CarReading, type CarRow, type CarSign } from '../../../../api/src/consumer/car-reading';
import type { ComfortCheck, VehicleComfort } from '../../../../api/src/consumer/car-d16';
import { filteredBrandAiLine } from '../../../../api/src/consumer/brand-prose';
import { cells, ordinal } from '../../chart/model';
import './car-brands.css';

type Copy = ReturnType<typeof brandsCatalogue>;
type Text = (key: BrandsKey, fields?: Record<string, string | number>) => string;
const areaKeys = ['brandsAreas1', 'brandsAreas2', 'brandsAreas3', 'brandsAreas4', 'brandsAreas5', 'brandsAreas6', 'brandsAreas7', 'brandsAreas8', 'brandsAreas9', 'brandsAreas10', 'brandsAreas11', 'brandsAreas12'] as const;
const bands = ['supportive', 'steady', 'take_care'] as const;
const bandLabels = { supportive: 'brandsV3Supportive', steady: 'brandsSteady', take_care: 'brandsV3TakeCare' } as const;
const popular = new Set(['maruti', 'tata-motors', 'mahindra', 'hyundai', 'toyota', 'kia', 'honda', 'mg', 'suzuki', 'skoda']);
const toggleKey = 'car-brands-v3:view';
// Hindi house placements and rulership clauses take the oblique ordinal.
function obliqueOrdinal(copy: Copy, locale: Locale, house: number) {
  const value = ordinal(copy.common, house);
  return locale === 'hi' && value ? value.replace(/वाँ$/u, 'वें').replace(/ा$/u, 'े') : value;
}

const area = (t: Text, n: number) => t(('brandsV3Area' + n) as BrandsKey);

function relationshipArea(t: Text, locale: Locale, house: number) {
  return locale === 'hi' && (house === 1 || house === 3 || house === 9 || house === 11)
    ? t(`brandsV3Area${house}Oblique`) : area(t, house);
}

export function carText(copy: Copy): Text {
  return (key, fields = {}) => copy.text(key).replace(/\{(\w+)\}/g, (source, field: string) =>
    Object.hasOwn(fields, field) ? String(fields[field]) : source);
}

function Pill({ band, children }: { band: CarBand; children: ReactNode }) {
  return <span className="car-pill" data-band={band}>{children}</span>;
}

const comfortHeadlines = {
  supportive: 'brandsV3ComfortSupportive', steady: 'brandsV3ComfortSteady', take_care: 'brandsV3ComfortCare',
} as const;
const comfortCompact = {
  supportive: 'brandsV3ComfortCompactGood', steady: 'brandsV3ComfortCompactSteady', take_care: 'brandsV3ComfortCompactCare',
} as const;

function comfortCheckText(check: ComfortCheck): BrandsKey {
  if (check.factor === 3) {
    return { good: 'brandsV3ComfortGoodSupport', neutral: 'brandsV3ComfortNeutralSupport', strained: 'brandsV3ComfortStrainedSupport' }[check.tone] as BrandsKey;
  }
  if (check.factor === 1) {
    if (check.tone === 'strained') return 'brandsV3ComfortStrainedVenus';
    return ({
      own: 'brandsV3ComfortOwnVenus', exalted: 'brandsV3ComfortExaltedVenus', friendly: 'brandsV3ComfortFriendlyVenus',
      relieved: 'brandsV3ComfortRelievedVenus',
    } as const)[check.dignity as 'own' | 'exalted' | 'friendly' | 'relieved'] ?? 'brandsV3ComfortNeutralVenus';
  }
  if (check.tone === 'strained') return 'brandsV3ComfortStrainedLord';
  if (check.dignity === 'relieved') return 'brandsV3ComfortRelievedLord';
  if (check.dignity === 'friendly') return 'brandsV3ComfortFriendlyLord';
  return check.tone === 'good' ? 'brandsV3ComfortGoodLord' : 'brandsV3ComfortNeutralLord';
}

export function ComfortTrace({ trace, locale }: { trace: readonly string[]; locale: Locale }) {
  const t = carText(brandsCatalogue(locale));
  return <details className="car-card car-rules">
    <summary><GlyphIcon name="lockx" size={16} /> {t('brandsV3ComfortAdmin')} <span>{t('brandsV3AdminsOnly')}</span></summary>
    <ul>{trace.map((line, index) => <li key={index}>{line}</li>)}</ul>
  </details>;
}

export function ComfortCard({ comfort, locale, timeHref, id = 'vehicle-comfort' }: {
  comfort: VehicleComfort; locale: Locale; timeHref: string; id?: string;
}) {
  const copy = brandsCatalogue(locale);
  const t = carText(copy);
  if (comfort.state === 'hidden') return <section className="car-card car-comfort" id={id}>
    <h3 className="car-eyebrow"><Icon name="clock" /> {t('brandsV3ComfortTitle')}</h3>
    <strong className="car-comfort-lead">{t('brandsV3ComfortHidden')}</strong>
    <p>{t('brandsV3ComfortHiddenBody')}</p>
    <a className="car-comfort-time-link" href={timeHref}>{t('brandsV3ComfortTimeLink')}</a>
  </section>;
  type Planet = Extract<ComfortCheck, { planet: string }>['planet'];
  const planetName = (planet: Planet) => {
    const titleCase = (planet[0].toUpperCase() + planet.slice(1)) as Capitalize<Planet>;
    return copy.common[`chart${titleCase}`];
  };
  const targets = { venus: 'brandsV3ComfortContactVenus', fourth: 'brandsV3ComfortContactFourth', both: 'brandsV3ComfortContactBoth' } as const;
  const list = new Intl.ListFormat(locale);
  const notes = (['venus', 'fourth', 'both'] as const).flatMap(contact => {
    const matching = comfort.modifier.filter(entry => entry.contact === contact);
    return matching.length ? [t(matching.length === 1 ? 'brandsV3ComfortModifierOne' : 'brandsV3ComfortModifierBoth', {
      planet: list.format(matching.map(({ planet }) => planetName(planet))), target: t(targets[contact]),
    })] : [];
  });
  return <section className="car-card car-comfort" id={id}>
    <header className="car-comfort-header">
      <h3 className="car-eyebrow">{t('brandsV3ComfortTitle')}</h3>
      <Pill band={comfort.band}>{t(bandLabels[comfort.band])}</Pill>
    </header>
    <p className="car-comfort-lead">{t(comfortHeadlines[comfort.band])}</p>
    <ul className="car-comfort-checks">{comfort.checks.map(check => <li key={check.factor}>
      <span aria-hidden="true" className="car-comfort-mark" data-tone={check.tone}>
        {check.tone === 'good' ? <GlyphIcon name="check2" size={14} /> : <GlyphIcon name="info" size={14} />}
      </span>
      <span>{t(comfortCheckText(check), { planet: 'planet' in check ? planetName(check.planet) : '' })}</span>
    </li>)}</ul>
    {comfort.venusIsFourthLord && <p className="car-comfort-note">{t('brandsV3ComfortDoubleVenus')}</p>}
    {notes.length > 0 && <p className="car-comfort-note">{notes.join(' ')}{comfort.band !== 'take_care' && ' ' + t('brandsV3ComfortModifierAside')}</p>}
    <p className="car-comfort-foot">{t('brandsV3ComfortFoot')}</p>
    <ComfortExplainer locale={locale} />
  </section>;
}

export function ComfortExplainer({ locale, open }: { locale: Locale; open?: boolean }) {
  const t = carText(brandsCatalogue(locale));
  return <details open={open}>
    <summary>{t('brandsV3ComfortHow')} <GlyphIcon name="down" size={16} /></summary>
    <ol>{(['Chart', 'Factors', 'Time', 'Brands'] as const).map(item =>
      <li key={item}>{t(`brandsV3ComfortHow${item}`)}</li>)}</ol>
  </details>;
}

export function ComfortCompactRow({ comfort, locale, href }: {
  comfort?: VehicleComfort | null; locale: Locale; href: string;
}) {
  const t = carText(brandsCatalogue(locale));
  if (comfort?.state !== 'shown') return null;
  return <a className="car-card car-comfort-link" href={href}>
    <GlyphIcon name="car" size={18} />
    <span><strong>{t('brandsV3ComfortCompact', { band: t(bandLabels[comfort.band]) })}</strong><small>{t(comfortCompact[comfort.band])}</small></span>
  </a>;
}

function RowGroup({ title, sub, count, entries, limit, row, t }: {
  title?: string; sub?: string; count?: boolean; entries: readonly CarRow[]; limit?: number;
  row: (row: CarRow) => ReactNode; t: Text;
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

function CompareCars({ rows, locale, link }: {
  rows: readonly CarRow[]; locale: Locale; link: (slug: string) => string;
}) {
  const t = carText(brandsCatalogue(locale));
  const [goal, setGoal] = useState(0);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [use, setUse] = useState('own');
  const current = rows.find(row => row.slug === first);
  const next = rows.find(row => row.slug === second);
  function match(row: CarRow) {
    if (row.house === goal) return row.hit === 'sign' ? 'carLoose' : 'carDirect';
    return row.related?.includes(goal) ? 'carSecondary' : 'carOther';
  }
  const options = (list: readonly CarRow[], excluded: string) => list.map(row =>
    <option key={row.slug} value={row.slug} disabled={row.slug === excluded}>{row.name}</option>);
  const summary = (row?: CarRow) => row?.house && row.band ? <article>
    <div><a href={link(row.slug)}>{row.name} ›</a><Pill band={row.band}>{t(bandLabels[row.band])}</Pill></div>
    <p>{row.star} · {area(t, row.house)}</p>
    {goal > 0 && match(row) !== 'carOther' && <small>{area(t, goal)} · {t(match(row))}</small>}
    {row.hit === 'sign' && row.house !== goal && <small>{t('carLoose')}</small>}
    {!!row.related?.length && <p><strong>{t('carSecondary')}</strong> · {row.related.map(n => area(t, n)).join(' · ')}</p>}
  </article> : null;
  return <details className="car-card car-compare">
    <summary>{t('carCompare')}</summary>
    <label>{t('carGoal')}<select value={goal} onChange={e => setGoal(Number(e.target.value))}>
      <option value={0}>{t('brandsAll')}</option>
      {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{area(t, i + 1)}</option>)}
    </select></label>
    <label>{t('carCurrent')}<select value={first} onChange={e => setFirst(e.target.value)}>
      <option value="">{t('carPick')}</option>{options(rows, second)}
    </select></label>
    <label>{t('carNext')}<select value={second} onChange={e => setSecond(e.target.value)}>
      <option value="">{t('carPick')}</option>
      {goal ? (['carDirect', 'carSecondary', 'carLoose', 'carOther'] as const).map(key => {
        const entries = rows.filter(row => match(row) === key);
        return entries.length ? <optgroup key={key} label={t(key)}>{options(entries, first)}</optgroup> : null;
      }) : options(rows, first)}
    </select></label>
    <div aria-live="polite">
      {summary(current)}{summary(next)}
      {current?.house && next?.house && <p>{current.house === next.house ? t('carShared')
        : t('carDifferent', { first: area(t, current.house), second: area(t, next.house) })}</p>}
    </div>
    <label>{t('carUse')}<select value={use} onChange={e => setUse(e.target.value)}>
      <option value="own">{t('carOwn')}</option><option value="lease">{t('carLease')}</option>
      <option value="family">{t('carFamily')}</option>
    </select></label>
    <p>{t(use === 'own' ? 'carOwnNote' : use === 'lease' ? 'carLeaseNote' : 'carFamilyNote')}</p>
    <small>{t('carLimits')}</small>
  </details>;
}

export function CarList({ locale, name, rows, base, href, rising, sample, comfort, comfortTrace }: {
  locale: Locale; name: string; rows: readonly CarRow[]; base: string;
  href: (path: string) => string; rising?: CarSign | null; sample?: boolean;
  comfort?: VehicleComfort | null; comfortTrace?: readonly string[];
}) {
  const copy = brandsCatalogue(locale);
  const t = carText(copy);
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale);
  const placementSummary = (row: CarRow) => {
    const p = row.placement;
    if (!p) return undefined;
    const intro = [p.star, t('brandsPadaN', { n: number.format(p.pada) }), c[`chart${p.sign}`]].join(' · ');
    return p.house ? intro + ' → ' + t('brandsHouseWithAreas', {
      n: ordinal(c, p.house), areas: t(areaKeys[p.house - 1]),
    }) : intro;
  };
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CarBand | 'all'>('all');
  const [byArea, setByArea] = useState(false);
  const scrollKey = 'car-brands-v3:scroll:' + base;
  useLayoutEffect(() => {
    try {
      setByArea(localStorage.getItem(toggleKey) === 'area');
      const saved = sessionStorage.getItem(scrollKey);
      if (saved === null) return;
      sessionStorage.removeItem(scrollKey);
      const frame = requestAnimationFrame(() => window.scrollTo(0, Number(saved)));
      return () => cancelAnimationFrame(frame);
    } catch {
      return;
    }
  }, [scrollKey]);
  function chooseView(value: boolean) {
    setByArea(value);
    try { localStorage.setItem(toggleKey, value ? 'area' : 'result'); } catch { /* Device storage is optional. */ }
  }
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  const search = normalize(query);
  const sorted = [...rows].sort((a, b) => a.name < b.name ? -1 : Number(a.name > b.name));
  const grouped = bands.map(band => sorted.filter(row => row.band === band));
  const hasBands = grouped.some(entries => entries.length);
  const selected = filter !== 'all' && grouped[bands.indexOf(filter)].length > 0 ? filter : 'all';
  const filtered = sorted.filter(row => normalize(row.name).includes(search));
  const houses = Array.from({ length: 12 }, (_, index) => index + 1).map(house => {
    const entries = sorted.filter(row => row.house === house);
    return { house, entries, supportive: entries.filter(row => row.band === 'supportive').length };
  }).sort((a, b) => b.supportive - a.supportive || a.house - b.house);
  const houseTitle = (n: number) => t('brandsYourHouse', { n: ordinal(copy.common, n) });
  const row = (item: CarRow) => {
    const { name, slug, band, house, hit, star } = item;
    const subtitle = house ? t(hit === 'sign' ? 'brandsV3RowTouches' : 'brandsV3RowLights', {
      area: byArea && !search ? t('brandsV3ThisArea') : relationshipArea(t, locale, house),
    }) : '';
    const showStar = star && (!house || byArea && !search);
    return <a className="car-row" href={href(base + '/' + slug)} onClick={() => {
      try { sessionStorage.setItem(scrollKey, String(window.scrollY)); } catch { /* Device storage is optional. */ }
    }}>
      <span><strong title={placementSummary(item)}>{name}</strong><small>{subtitle}{showStar && subtitle && ' · '}{showStar && t('brandsV3StarWord', { star })}</small></span>
      {band && <Pill band={band}>{t(bandLabels[band])}</Pill>}
      <GlyphIcon name="chev" />
    </a>;
  };
  return <div className="car-list">
    <section className="car-hero">
      <div className="car-eyebrow car-person">{t('brandsV3For', { name })}{rising && ' · ' + t('brandsV3Rising', { sign: copy.common[`chart${rising}`] })}</div>
      <h2>{t('brandsV3ListTitle')}</h2><p>{t(hasBands ? 'brandsV3ListLead' : 'brandsV3NoTimeList')}</p>
      {hasBands && <div className="car-pills">{bands.map((band, index) => grouped[index].length > 0 &&
        <Pill key={band} band={band}>{grouped[index].length} {t(bandLabels[band])}</Pill>)}</div>}
    </section>
    {comfort && <ComfortCard comfort={comfort} locale={locale} timeHref={href('/more/me/family')} />}
    {!hasBands && <a className="car-add-time" href={href('/more/me/family')}>{t('brandsAddTimeButton')}</a>}
    {hasBands && <CompareCars rows={sorted} locale={locale} link={slug => href(base + '/' + slug)} />}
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
        <button type="button" aria-pressed={selected === 'all'} onClick={() => setFilter('all')}>{t('brandsAll')} {rows.length}</button>
        {bands.map((band, index) => grouped[index].length > 0 && <button key={band} type="button"
          aria-pressed={selected === band} onClick={() => setFilter(band)}>{t(bandLabels[band])}</button>)}
      </div>}
    </>}
    <div className="car-results" aria-live="polite">
      {!filtered.length ? <div className="car-card">
        <h2>{t('brandsV3Unknown', { q: query.trim() })}</h2><p>{t('brandsV3UnknownBody')}</p>
        <button className="car-ghost" type="button" onClick={() => { setQuery(''); setFilter('all'); }}>{t('brandsV3SeeAll', { n: rows.length })}</button>
      </div> : search || !hasBands ? <RowGroup entries={filtered} row={row} t={t} />
        : byArea ? houses.map(({ house, entries }) => <RowGroup key={house}
          title={area(t, house)} sub={houseTitle(house)} count entries={entries} limit={3} row={row} t={t} />)
        : <>
          {selected === 'all' && <RowGroup title={t('brandsV3Popular')} sub={t('brandsV3PopularSub')}
            entries={grouped.flat().filter(entry => popular.has(entry.slug))} row={row} t={t} />}
          {bands.map((band, index) => (selected === 'all' || selected === band) && <RowGroup key={band}
            title={t(band === 'supportive' ? 'brandsV3BandSupportive' : bandLabels[band])} sub={band === 'take_care' ? t('brandsV3CareSub') : undefined}
            count entries={grouped[index]} limit={selected === 'all' ? 4 - index : undefined} row={row} t={t} />)}
        </>}
    </div>
    {comfortTrace && <ComfortTrace trace={comfortTrace} locale={locale} />}
    <footer className="car-note">{t('brandsV3ListFooter')}{sample && <p>{t('brandsCarSample')}</p>}</footer>
  </div>;
}

function CarKundali({ activation, name, person, lord, lordHouse, copy, t }: {
  activation: NonNullable<CarReading['activation']>; name: string; person: string;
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

function Bring({ icon, title, children }: { icon: Parameters<typeof GlyphIcon>[0]['name']; title: string; children: string }) {
  return <div className="car-bring"><span><GlyphIcon name={icon} size={16} /></span>
    <div><strong>{title}</strong><p>{children}</p></div></div>;
}

const whereKeys = { lagna: 'Lagna', same_pada_cusp: 'Cusp', cusp: 'Cusp', planet: 'Planet', sign: 'Sign' } as const;

export function CarDetail({ reading, person, locale, href, sample, ruleChain, aiLine, comfort, comfortTrace, comfortHref }: {
  reading: CarReading; person: string; locale: Locale; href: (path: string) => string;
  sample?: boolean; ruleChain?: readonly string[]; aiLine?: string | null;
  comfort?: VehicleComfort | null; comfortTrace?: readonly string[]; comfortHref?: string;
}) {
  const copy = brandsCatalogue(locale);
  const toolCopy = catalogue(locale);
  const { common: c } = copy;
  const t = carText(copy);
  const { name, sound, star, pada, sign, activation } = reading;
  const lord = c[`chart${reading.lord}`];
  const ord = (house: number) => obliqueOrdinal(copy, locale, house);
  const houseTitle = (house: number) => t('brandsYourHouse', { n: ordinal(c, house) });
  const lordHouse = activation?.lord.house ?? 0;
  const rules = activation?.lord.via?.rules ?? activation?.lord.rules ?? [];
  const via = activation?.lord.via?.planet;
  const rulesClause = rules.length ? t(via ? 'brandsV3Via' : 'brandsV3Rules', {
    list: new Intl.ListFormat(locale).format(rules.map(n => t('brandsV3HouseOrder', { n: ord(n) }))), via: via ? c[`chart${via}`] : '',
  }) : '';
  const house = activation?.house ?? 0;
  const location = activation ? whereKeys[activation.hit] : null;
  const care = activation?.care?.[0];
  const fields = { name, sound, star, lord, n: ord(house), sign: c[`chart${sign}`],
    planet: activation?.planets[0] ? c[`chart${activation.planets[0].planet}`] : lord };
  const flavourNumber = reading.flavour.slice('vb.nk.'.length);
  const flavour = t(`brandsV3Flavour.${flavourNumber}` as BrandsKey);
  const titleKey = `brandsV3FlavourTitle.${flavourNumber}` as BrandsKey;
  const bodyKey = `brandsV3FlavourBody.${flavourNumber}` as BrandsKey;
  const starBody = copy.has(bodyKey) ? t(bodyKey, fields) : t('brandsV3StepStarBody', { ...fields, flavour });
  const lineKey = `brandsV3FlavourBring.${flavourNumber}` as BrandsKey;
  const fullArea = (n: number) => n === 3 || n === 4 || n === 9 ? t(`brandsV3Area${n}Full`) : area(t, n);
  const support = (n: number) => t(`brandsV3Support.${n}` as BrandsKey);
  const ai = filteredBrandAiLine(aiLine ?? null);
  const careOccupies = care && care.why !== 'aspect' && care.why !== 'lord_debilitated';
  const step = (label: BrandsKey, title: string, body: string) => <li>
    <span className="car-eyebrow">{t(label)}</span><strong>{title}</strong><p>{body}</p>
  </li>;
  const gate = activation?.gateDetail;
  const contactKeys = { venus_sign: 'brandsV3GateSharesVenus', near_venus: 'brandsV3GateNear', fourth: 'brandsV3NearFourth' } as const;
  const meaning = (n: number, body: string) => <div className="car-meaning" key={n + body}>
    <b>{n}</b><div><strong>{fullArea(n)}</strong><p>{body}</p></div>
  </div>;
  return <article className="car-detail">
    <section className="car-hero">
      <div className="car-hero-meta">{activation
        ? <><Pill band={activation.band}>{t('brandsV3NameMatch', { band: t(bandLabels[activation.band]) })}</Pill><span>{t('brandsV3For', { name: person })}</span></>
        : <span className="car-time-prompt">{t('brandsV3NoTimePill')}</span>}</div>
      <h2>{activation ? t(activation.hit === 'sign' && !care ? 'brandsV3HeadSign'
        : (care ? `brandsV3HeadCare.${house}` : `brandsV3Head.${house}`) as BrandsKey, { name, area: relationshipArea(t, locale, house) })
        : t('brandsV3NoTimeHead', fields)}</h2>
      <p>{location ? t(care ? 'brandsV3CarePlace' : 'brandsV3Lead', {
        ...fields, where: t(`brandsV3Where${location}`, fields),
        areas: house === 4 ? t('brandsV3Area4Lead') : fullArea(house),
      })
        : t('brandsV3NoTimeLead', fields)}{care && ' ' + t(careOccupies ? 'brandsV3LeadCare' : 'brandsV3CareAspectLead', { planet: c[`chart${care.planet}`] })}</p>
      {activation && <><div className="car-chain">{[name, '“' + sound + '”', star, houseTitle(house)].map((chip, index) =>
        <span key={index}><b>{chip}</b>{index < 3 && ' → '}</span>)}</div>
        {lordHouse > 0 && <div className="car-guide"><i /> {t('brandsV3Guide', { star, lord, n: ord(lordHouse) })}</div>}</>}
    </section>
    <ComfortCompactRow comfort={comfort} locale={locale} href={comfortHref ?? href('/more/brands/cars') + '#vehicle-comfort'} />
    <section>
      {activation && <header className="car-section-header"><div><h2>{t('brandsV3LinkTitle', { name })}</h2><p>{t('brandsV3LinkSub')}</p></div></header>}
      <ol className="car-card car-steps">
        {step('brandsV3StepName', t('brandsV3StepNameTitle', fields), reading.alias
          ? t('brandsV3StepAlias', { ...fields, alias: reading.alias }) : t('brandsV3StepNameBody'))}
        {step('brandsV3StepStar', t('brandsV3StepStarTitle', { star, ord: ordinal(c, pada) }), activation ? starBody : t('brandsV3StarOnlyBody', { ...fields, flavour }))}
        {location ? step('brandsV3StepWhere', houseTitle(house), t(`brandsV3Land${location}`, {
          ...fields, n: location === 'Cusp' ? ordinal(c, house) : fields.n,
        }))
          : step('brandsV3StepWhere', t('brandsV3NoTimeStep3'), t('brandsV3NoTimeStep3Body'))}
        {activation && lordHouse > 0 && step('brandsV3StepGuide', t('brandsV3StepGuideTitle', { lord, n: ord(lordHouse) }),
          t('brandsV3StepGuideBody', { star, lord, n: ord(lordHouse), rules: rulesClause, areas: fullArea(lordHouse) }))}
      </ol>
    </section>
    {activation ? <>
      <section><h2>{t('brandsV3ChartTitle')}</h2><div className="car-card">
        <CarKundali activation={activation} person={person} name={name} lord={lord} lordHouse={lordHouse} copy={copy} t={t} />
        {activation.areas.map(({ house, role }) => meaning(house, role === 'main' ? t('brandsV3MeaningMain', { name })
          : role === 'lord' ? t('brandsV3MeaningLord', { lord, star })
            : t('brandsV3MeaningPlanet', { planet: c[`chart${activation.planets.find(p => p.house === house)!.planet}`], star })))}
      </div></section>
      <section><h2>{t('brandsV3GateTitle')}</h2><div className="car-card">
        <p>{t('brandsV3GateLead')}</p>
        <ul className="car-checks">
          <li data-pass={activation.gate === 'comfortable'}>{t(activation.gate === 'comfortable' ? 'brandsV3GateVenusOk' : 'brandsV3GateVenusSoft', { n: ord(activation.venusHouse) })}</li>
          {gate && <li data-pass="true">{t(gate.fourthLord.house === activation.venusHouse ? 'brandsV3Gate4Same' : 'brandsV3Gate4Other', {
            planet: c[`chart${gate.fourthLord.planet}`], n: ord(gate.fourthLord.house),
          })}</li>}
          {gate?.contacts?.map(({ planet, placement }) => <li key={planet + placement}>
            {t(contactKeys[placement], { planet: c[`chart${planet}`] })}
          </li>)}
        </ul>
        <Pill band={{ comfortable: 'supportive', steady: 'steady', gentle: 'take_care' }[activation.gate] as CarBand}>
          {t(({ comfortable: 'brandsV3GateResultComfortable', steady: 'brandsV3GateResultSteady', gentle: 'brandsV3GateResultGentle' } as const)[activation.gate])}
        </Pill>
      </div></section>
      <section className="car-card"><h3 className="car-eyebrow car-star-label">{t('brandsV3InStar', { star })}</h3>
        {activation.planets.length ? activation.planets.map(p => <p key={p.planet}>{t('brandsV3PlanetLine', {
          planet: p.samePada ? t('brandsV3SameQuarter', { planet: c[`chart${p.planet}`] }) : c[`chart${p.planet}`], n: ord(p.house),
        })} · {t(`brandsV3Planet${p.planet}`)}</p>) : <p>{t('brandsV3None', { ...fields, n: ordinal(c, house) })}</p>}
      </section>
      {activation.houseRuler && <section className="car-card car-links">
        <h3>{t('carLinks')}</h3>
        <p>{t('carRulerLine', {
          planet: c[`chart${activation.houseRuler.planet}`], sign: c[`chart${activation.houseRuler.sign}`],
        })} {activation.houseRuler.condition !== 'mixed' &&
          t(activation.houseRuler.condition === 'strong' ? 'carStrong' : 'carStrained')}</p>
        <p><strong>{houseTitle(activation.houseRuler.house)}</strong> · {fullArea(activation.houseRuler.house)}</p>
        {activation.houseRuler.house !== house && <p>{support(activation.houseRuler.house)}</p>}
        {activation.connections?.map(({ planet, via, rules }) => <div key={planet}>
          <strong>{via ? t('carVia', { planet: c[`chart${planet}`], via: c[`chart${via}`] })
            : t('carRules', { planet: c[`chart${planet}`] })}</strong>
          <p>{rules.map(fullArea).join(' · ')}</p>
        </div>)}
      </section>}
      <section><h2>{t('brandsV3MayBring', { name })}</h2><div className="car-card">
        <Bring icon="home2" title={area(t, house)}>{support(house)}</Bring>
        <Bring icon="family" title={copy.has(titleKey) ? t(titleKey) : flavour}>
          {copy.has(lineKey) ? t(lineKey) : t('brandsV3FlavourBring', { flavour })}
        </Bring>
        <Bring icon="study" title={lordHouse === 9 ? t('brandsV3MentorsJourneys') : area(t, lordHouse)}>{support(lordHouse)}</Bring>
        <p className="car-timing"><GlyphIcon name="clock" size={15} /> {t('brandsV3Timing')}</p>
        {ai && <p className="car-ai"><span className="brands-ai">✦ {t('brandsAi')}</span> {ai}</p>}
      </div></section>
      {care && activation.band === 'take_care' && <section className="car-card car-care">
        <h2><GlyphIcon name="shield" size={18} /> {t('brandsV3CareTitle')}</h2><p>{t(!careOccupies ? 'brandsV3CareAspect' : care.why === 'two_malefics' ? 'brandsV3CarePair' : 'brandsV3CareLine', {
          planet: c[`chart${care.planet}`], n: ord(care.house), careLine: t(`brandsV3Care${care.house}` as BrandsKey),
        })}</p><p>{t('brandsV3CareKeep', { name })}</p>
      </section>}
      <a className="car-planner" href={href('/planning/dates/results?activity=vehicle-purchase')}>{t('brandsV3Planner')}</a>
      <details className="car-card car-how"><summary>{t('brandsV3How')}</summary>
        <ol>{([1, 2, 3, 4] as const).map(n => <li key={n}>{t(`brandsV3How${n}`)}</li>)}</ol>
        <p>{t('brandsV3HowNote')}</p>
      </details>
    </> : <>
      <a className="car-add-time" href={href('/more/me/family')}>{t('brandsAddTimeButton')}</a>
      <a className="car-planner" href={href('/planning/dates/results?activity=vehicle-purchase')}>{t('brandsV3Planner')}</a>
    </>}
    {comfortTrace && <ComfortTrace trace={comfortTrace} locale={locale} />}
    {sample && ruleChain && <details className="car-card car-rules">
      <summary><GlyphIcon name="lockx" size={16} /> {t('brandsHowWorked')} <span>{t('brandsV3AdminsOnly')}</span></summary>
      <ul>{ruleChain.map(rule => <li key={rule}>{rule}</li>)}</ul>
    </details>}
    <aside className="car-safety"><GlyphIcon name="info" size={18} /><div><strong>{t('brandsV3SafetyTitle')}</strong><p>{t('brandsV3SafetyBody')}</p></div></aside>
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
