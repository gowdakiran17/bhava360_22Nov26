'use client';

import { useState, type ReactNode } from 'react';
import { brandsNamesCopy, catalogue, type Locale } from '@bhava360/i18n';
import { GlyphIcon } from '@bhava360/ui';
import { brandsCatalogue, type BrandsKey } from '../../../../../packages/i18n/src/brands';
import { carHouse, type CarBand, type CarChart, type CarReading, type CarRow, type CarSign } from '../../../../api/src/consumer/car-reading';
import { cells, ordinal } from '../../chart/model';
import { northHouses } from '../../chart/kundali';
import './car-brands.css';

type Copy = ReturnType<typeof brandsCatalogue>;
type Text = (key: BrandsKey, fields?: Record<string, string | number>) => string;
const bands = ['supportive', 'steady', 'take_care'] as const;
const bandLabels = { supportive: 'brandsSupportive', steady: 'brandsSteady', take_care: 'brandsTakeCarePill' } as const;
const hitLabels = {
  lagna: 'brandsLagnaStar', same_pada_cusp: 'brandsCuspSameStar', cusp: 'brandsCuspSameStar',
  planet: 'brandsPlanetHit', sign: 'brandsSignOnly',
} as const;
const gateLabels = {
  comfortable: 'brandsGateComfortable', steady: 'brandsGateSteady', gentle: 'brandsGateGentle',
} as const;
const areaKeys = [
  'brandsAreas1', 'brandsAreas2', 'brandsAreas3', 'brandsAreas4', 'brandsAreas5', 'brandsAreas6',
  'brandsAreas7', 'brandsAreas8', 'brandsAreas9', 'brandsAreas10', 'brandsAreas11', 'brandsAreas12',
] as const;

export function carText(copy: Copy): Text {
  return (key, fields = {}) => copy.text(key).replace(/\{(\w+)\}/g, (source, field: string) =>
    Object.hasOwn(fields, field) ? String(fields[field]) : source);
}

function Pill({ band, children }: { band: CarBand; children: ReactNode }) {
  return <span className="car-pill" data-band={band}>{children}</span>;
}

export function CarList({ locale, name, rows, base, href, sample, rising }: {
  locale: Locale; name: string; rising?: CarSign | null; rows: readonly CarRow[]; base: string; href: (path: string) => string; sample?: boolean;
}) {
  const copy = brandsCatalogue(locale);
  const t = carText(copy);
  const c = catalogue(locale);
  const number = new Intl.NumberFormat(locale);
  const subtitle = (row: CarRow) => {
    const p = row.placement;
    if (!p) return undefined;
    const intro = [p.star, t('brandsPadaN', { n: number.format(p.pada) }), c[`chart${p.sign}`]].join(' · ');
    return p.house ? intro + ' → ' + t('brandsHouseWithAreas', {
      n: ordinal(c, p.house), areas: t(areaKeys[p.house - 1]),
    }) : intro;
  };
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<CarBand | 'all'>('all');
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();
  const search = normalize(query);
  const filtered = rows.filter(row => normalize(row.name).includes(search) && (filter === 'all' || row.band === filter));
  const hasBands = rows.some(row => row.band);
  return <div className="car-list">
    <label className="car-search">
      <GlyphIcon name="search" size={19} />
      <input type="search" maxLength={50} value={query} onChange={event => setQuery(event.target.value)}
        aria-label={t('brandsSearch')} placeholder={t('brandsSearch')} />
    </label>
    {(hasBands || !sample) && <div className="car-filters">
      {(['all', ...bands] as const).map(band => <button key={band} type="button"
        aria-pressed={filter === band} onClick={() => setFilter(band)}>
        {band === 'all' ? sample ? t('brandsAll') + ' ' + rows.length : c.namesAll : t(bandLabels[band])}
      </button>)}
    </div>}
    {sample ? <p className="car-safety">{t('brandsCarSafety')}</p>
      : rising && <p>{c.toolsCarIntro.replace('{name}', () => name).replace('{sign}', c[`chart${rising}`])}</p>}
    {!hasBands && <a href={href('/more/me/family')}>{t('brandsAddTimeTitle')}</a>}
    <div className="car-results" aria-live="polite">
      {!filtered.length && <p>{filter === 'all' ? t('brandsMissing') : brandsNamesCopy(locale).brandsTrySearch}</p>}
      {[...bands, null].map(band => {
        const entries = filtered.filter(row => row.band === band);
        return entries.length > 0 && <section key={band ?? 'all'}>
          {band && <h2>{t('brandsBandFor', { band: t(bandLabels[band]), name })}</h2>}
          {entries.map(row => {
            const content = <>
              <span className="car-icon"><GlyphIcon name="car" size={15} /></span>
              <span className="car-row-copy"><strong>{row.name}</strong>{!sample && subtitle(row) && <small>{subtitle(row)}</small>}</span>
              {band && <Pill band={band}>{t(bandLabels[band])}</Pill>}
            </>;
            return sample && row.slug !== 'toyota' && row.slug !== 'maruti'
              ? <div className="car-row" key={row.slug}>{content}</div>
              : <a className="car-row" key={row.slug} href={href(base + '/' + row.slug)}>{content}</a>;
          })}
        </section>;
      })}
    </div>
    {!sample && <p>{c.toolsCarCount.replace('{count}', number.format(rows.length))}</p>}
  </div>;
}

function CarKundali({ chart, house, name, copy, t }: {
  chart: CarChart; house: number; name: string; copy: Copy; t: Text;
}) {
  const [north, setNorth] = useState(false);
  const { common: c } = copy;
  return <>
    <div className="car-chart-toggle car-filters" role="group" aria-label={c.chartLayout}>
      <button type="button" aria-pressed={!north} onClick={() => setNorth(false)}>{t('brandsChartSouth')}</button>
      <button type="button" aria-pressed={north} onClick={() => setNorth(true)}>{t('brandsChartNorth')}</button>
    </div>
    <div className="car-chart" data-north={north} role="group" aria-label={c.chartCenter}>
      {north && <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0L100 100M100 0L0 100M50 0L100 50L50 100L0 50Z" />
      </svg>}
      {cells.map(({ sign, row, col }) => {
        const n = carHouse(sign, chart.lagna);
        const geometry = north ? northHouses[n - 1] : null;
        const marker = n === house && <GlyphIcon name="car" size={15} />;
        return <div key={sign} className="car-cell" role="group"
          aria-label={t('brandsYourHouse', { n: ordinal(c, n) }) + ' · ' + c[`chart${sign}`]}
          data-activated={n === house} data-lagna={n === 1}
          style={geometry ? { clipPath: `polygon(${geometry[0]})` } : { gridRow: row, gridColumn: col }}>
          <div className="car-cell-content" style={geometry ? { left: geometry[1] + '%', top: geometry[2] + '%' } : undefined}>
            <span className="car-cell-label">
              {c[`chartShort${sign}`]} {n === 1 && <b>{t('brandsLagna')}</b>} <small>{n}</small>
            </span>
            <span className="car-cell-planets">{chart.placements.filter(p => p.sign === sign)
              .map(({ planet }) => c[`chartAbbr${planet}`]).join(' ')}</span>
            {north && marker}
          </div>
          {!north && marker}
        </div>;
      })}
      {!north && <div className="car-chart-center">
        <strong>{name}</strong><span>{t('brandsCarChartCenter')}</span><span>{t('brandsCarWhole')}</span>
      </div>}
    </div>
    <p>{t('brandsChartCaption')}</p>
  </>;
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return <section className="car-card"><h3>{label}</h3>{children}</section>;
}

export function CarDetail({ reading, person, locale, href, sample, ruleChain }: {
  reading: CarReading; person: string; locale: Locale; href: (path: string) => string;
  sample?: boolean; ruleChain?: readonly string[];
}) {
  const copy = brandsCatalogue(locale);
  const toolCopy = catalogue(locale);
  const { common: c } = copy;
  const t = carText(copy);
  const { name, star, lord, pada, sign, activation } = reading;
  const ord = (house: number) => ordinal(c, house);
  const areas = (house: number) => t(areaKeys[house - 1]);
  const houseAreas = (house: number) => t('brandsHouseWithAreas', { n: ord(house), areas: areas(house) });
  const list = new Intl.ListFormat(locale);
  const lordLine = t(lord === 'Sun' || lord === 'Moon' ? 'brandsLuminaryLordOnly' : 'brandsStarLordOnly', { lord: c[`chart${lord}`] });
  const house = activation?.house;
  return <article className="car-detail">
    <section className="car-hero">
      {activation ? <Pill band={activation.band}>{t(bandLabels[activation.band])}</Pill>
        : <span className="car-time-prompt">{sample ? t('brandsAddTimeTitle') : toolCopy.toolsStarOnly}</span>}
      <h2>{t('brandsActivateTitle')}</h2>
      <p>{t(activation || !sample ? 'brandsActivateLead' : 'brandsUnknownLead')}</p>
    </section>
    <Card label={t('brandsStarLabel')}>
      <h4>{star} · {t('brandsPadaN', { n: pada })}</h4>
      <p>{t('brandsInSign', { sign: c[`chart${sign}`] })}.</p>
      <p title={reading.sound}>{t(sample ? 'brandsFromSound' : 'brandsFromSoundWithValue', { name, sound: reading.sound })}</p>
    </Card>
    {activation && house ? <>
      <Card label={t('brandsWhereLands')}>
        <h4>{t('brandsYourHouse', { n: ord(house) })}</h4>
        <p>{t(hitLabels[activation.hit])}</p>
        <p>{house === 4 ? t('brandsHouse4') : house === 5 ? t('brandsHouse5') : t('brandsHouseIntro', { areas: areas(house) })}</p>
        <CarKundali chart={activation.chart} house={house} name={person} copy={copy} t={t} />
      </Card>
      <Card label={t('brandsPlanetsInStar')}>
        <p>{activation.planets.length ? list.format(activation.planets.map(({ planet, house }) =>
          t('brandsPlanetHouse', { planet: c[`chart${planet}`], house: houseAreas(house) })))
          : t('brandsNoPlanetsInStar', { star })}</p>
      </Card>
      <Card label={t('brandsStarLord')}>
        <p>{lord === 'Sun' && activation.lordHouses[0] === 4 ? t('brandsSunRules4')
          : lord === 'Ketu' ? t('brandsKetuNoHouses')
          : lordLine + (activation.lordHouses.length ? ' ' + t('brandsLordHouses', {
            houses: list.format(activation.lordHouses.map(houseAreas)),
          }) : '')}</p>
      </Card>
      <Card label={t('brandsVehicleGate')}><p>{t(gateLabels[activation.gate], { n: ord(activation.venusHouse) })}</p></Card>
      <div className="car-balance">
        <Card label={t('brandsMayBring')}><p>{lord === 'Sun' && pada === 2 && sign === 'Virgo' && house === 5
          ? t('brandsToyotaBring') : lord === 'Ketu' && sign === 'Leo' && house === 4
            ? t('brandsMarutiBring') : t('brandsGeneralBring', { areas: areas(house) })}</p></Card>
        <Card label={t('brandsTakeCare')}><p>{activation.careHouses.length
          ? t('brandsCareAreas', { areas: list.format(activation.careHouses.map(areas)) }) : t('brandsNoHardHouse')}</p></Card>
      </div>
      <a className="car-planner" href={href('/planning/dates/results?activity=vehicle-purchase')}>{t('brandsPlannerLink')} ›</a>
    </> : <>
      <Card label={t('brandsAddTimeTitle')}>
        <p>{t(sample ? 'brandsUnknownHouse' : 'brandsUnknownLead')}</p>
        <a className="car-add-time" href={href('/more/me/family')}>{t('brandsAddTimeButton')}</a>
      </Card>
      <Card label={t('brandsStarLord')}><p>{lordLine}</p></Card>
      <a className="car-planner" href={href('/planning/dates/results?activity=vehicle-purchase')}>{t('brandsPlannerLink')} ›</a>
    </>}
    <p className="car-note">{t('brandsModernNote')}</p>
    <p className="car-safety">{!sample && <><strong>{toolCopy.toolsSafetyFirst}</strong><br /></>}{t('brandsCarSafety')}</p>
    {ruleChain && <details className="car-rules">
      <summary><strong>{t('brandsAdminOnly')}</strong> · {t('brandsHowWorked')}</summary>
      <ul>{ruleChain.map(rule => <li key={rule}>{rule}</li>)}</ul>
    </details>}
    {sample && <p className="car-note">{t('brandsCarSample')}</p>}
  </article>;
}
