import type { ReactNode } from 'react';
import { chartDivisionCatalogue, type Locale } from '@bhava360/i18n';
import { Card, Chip, SegmentedControl, EmptyState } from '@bhava360/ui';
import { cells, houseLabel, houseTitle, ordinal, type ChartData, type Copy } from './model';

// The North chart fixes house one at the top and counts counterclockwise.
export const northHouses = [
  ['50% 0%,75% 25%,50% 50%,25% 25%', 50, 23],
  ['0% 0%,50% 0%,25% 25%', 25, 10],
  ['0% 0%,25% 25%,0% 50%', 8, 25],
  ['0% 50%,25% 25%,50% 50%,25% 75%', 24, 49],
  ['0% 50%,25% 75%,0% 100%', 8, 75],
  ['0% 100%,25% 75%,50% 100%', 25, 90],
  ['25% 75%,50% 50%,75% 75%,50% 100%', 50, 75],
  ['50% 100%,75% 75%,100% 100%', 75, 90],
  ['75% 75%,100% 50%,100% 100%', 92, 75],
  ['50% 50%,75% 25%,100% 50%,75% 75%', 76, 49],
  ['75% 25%,100% 0%,100% 50%', 92, 25],
  ['50% 0%,100% 0%,75% 25%', 75, 10],
] as const;

export function Kundali({
  c, locale, data, placeholder, open, selected, layout, setLayout, division, setDivision,
}: {
  c: Copy;
  locale: Locale;
  data: ChartData | null;
  placeholder?: ReactNode;
  open: (sheet: string) => void;
  selected: string;
  layout: 'South' | 'North';
  setLayout: (value: 'South' | 'North') => void;
  division: 'D1' | 'D9';
  setDivision: (value: 'D1' | 'D9') => void;
}) {
  const copy = chartDivisionCatalogue(locale);
  const natal = division === 'D1';
  const chart = natal ? data : data?.navamsa;
  const showTerms = data && data.details !== 'sample';
  const houses = cells.flatMap(cell => {
    const house = chart?.houses[cell.sign];
    return house ? [{ ...cell, ...house }] : [];
  });
  const rising = houses.find(h => h.n === 1);
  const southFallback = layout === 'North' && !natal && !rising && houses.length > 0;
  const north = layout === 'North' && !southFallback;
  const visible = houses.length > 0 && (!north || rising);
  const empty = data?.missingBirthTime && natal ? c.chartAddBirthTime :
    chart && north ? chart.gridHelp + ' ' + copy.chartChooseSouth :
      c.chartReadingUnavailable;

  return (
    <Card>
      <div className="kundali-controls">
        <SegmentedControl
          label={c.chartLayout}
          options={(['South', 'North'] as const).map(key => ({ key, label: c[`chart${key}`] }))}
          value={layout}
          onChange={setLayout}
        />
        <SegmentedControl
          label={c.chartDivision}
          options={(['D1', 'D9'] as const).map(key => ({ key, label: c[`chart${key}`] }))}
          value={division}
          onChange={setDivision}
        />
      </div>
      {showTerms && <p className="chart-help">{natal ? c.learnD1Meaning : c.learnD9Meaning}</p>}
      {visible ? <>
        <div className={north ? 'kundali-grid kundali-north' : 'kundali-grid'} role="group"
          aria-label={natal ? c.chartCenter : c.chartD9}>
          {north && <svg className="kundali-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 0L100 100M100 0L0 100M50 0L100 50L50 100L0 50Z" />
          </svg>}
          {(north ? [...houses].sort((a, b) => a.n! - b.n!) : houses).map(({ sign, row, col, n, label }) => {
            const geometry = north && n ? northHouses[n - 1] : null;
            const planets = chart!.planets.filter(p => p.signKey ? p.signKey === sign : n !== null && p.house === n);
            const title = houseTitle(c, n);
            const content = <span className="kundali-cell-content" style={geometry
              ? { left: geometry[1] + '%', top: geometry[2] + '%' } : undefined}>
              <span className="kundali-cell-heading">
                <span className="sign-name">{c[`chartShort${sign}`]}</span>
                {n !== null && <small>{n}</small>}
                {n === 1 && <strong>{c.chartLagna}</strong>}
              </span>
              <span className="cell-planets">
                {planets.map(({ key, motion }) => <b key={key} data-active={natal && key === 'Venus' && selected === c.chartVenusTitle}>
                  {c[`chartAbbr${key}`]}{motion && <sup>℞</sup>}
                </b>)}
              </span>
            </span>;
            const accessible = [
              n === null ? label : houseLabel(c, n) + ' · ' + label,
              ...planets.map(p => [p.name, p.motion].filter(Boolean).join(' · ')),
            ].join(', ');
            const props = {
              className: 'kundali-cell',
              'data-rising': n === 1,
              'data-side': geometry ? geometry[1] < 10 || geometry[1] > 90 : undefined,
              style: geometry ? { clipPath: `polygon(${geometry[0]})` } : { gridRow: row, gridColumn: col },
            };
            return natal ? <button key={sign} {...props} type="button"
              aria-pressed={selected === title} onClick={() => open(title)}>
                {content}<span className="sr-only">{accessible}</span>
              </button>
              : <div key={sign} {...props} tabIndex={0} role="group" aria-label={accessible}>{content}</div>;
          })}
          {!north && <div className="kundali-center">
            <b>{natal ? c.chartCenter : c.chartD9}</b>
            <span>{natal ? c.chartLahiri : c.chartLahiri.replace(/^D1/, division)}</span>
            <span>{c.chartWhole}</span>
          </div>}
        </div>
        <p className="chart-help">{north
          ? copy.chartNorthHelp.replace('{sign}', rising!.label)
          : chart!.gridHelp}{showTerms && ' ' + c.learnLagnaMeaning}</p>
        {southFallback && <p className="chart-help">{copy.chartChooseSouth}</p>}
      </> : (placeholder ?? <EmptyState title={empty} />)}
      {chart && <>
        <div className="chart-chips">
          {chart.planets.map(({ key, name, sign, house }) => natal
            ? <Chip key={key} selected={key === 'Venus' && (!selected || selected === c.chartVenusTitle)}
                onClick={() => open(key === 'Venus' ? c.chartVenusTitle : name)}>
                {name}{' '}<small>{house === null ? c.chartAddBirthTime : ordinal(c, house)}</small>
              </Chip>
            : <span key={key} className="chip">{name}{' '}<small>{sign}{house !== null && ' · ' + ordinal(c, house)}</small></span>)}
        </div>
        {natal && <p className="chart-help">{c.chartTap}</p>}
      </>}
      {!natal && data?.navamsa?.text && <p className="chart-help">{data.navamsa.text}</p>}
    </Card>
  );
}
