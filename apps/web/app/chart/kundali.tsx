import { useState, type ReactNode } from 'react';
import { Card, Chip, SegmentedControl, EmptyState } from '@bhava360/ui';
import { cells, houseLabel, ordinal, type ChartData, type Copy } from './model';

export function Kundali({
  c,
  data,
  placeholder,
  open,
  selected,
}: {
  c: Copy;
  data: ChartData | null;
  placeholder?: ReactNode;
  open: (sheet: string) => void;
  selected: string;
}) {
  const [layout, setLayout] = useState<'South' | 'North'>('South');
  const [division, setDivision] = useState<'D1' | 'D9'>('D1');
  return (
    <Card>
      <div className="kundali-controls">
        <SegmentedControl
          label={c.chartLayout}
          options={(['South', 'North'] as const).map((key) => ({
            key,
            label: c[`chart${key}`],
          }))}
          value={layout}
          onChange={setLayout}
        />
        <SegmentedControl
          label={c.chartDivision}
          options={(['D1', 'D9'] as const).map((key) => ({
            key,
            label: c[`chart${key}`],
          }))}
          value={division}
          onChange={setDivision}
        />
      </div>
      {data &&
      Object.keys(data.houses).length > 0 &&
      layout === 'South' &&
      division === 'D1' ? (
        <>
          <div className="kundali-grid" role="group" aria-label={c.chartCenter}>
            {cells.map(({ sign, row, col }) => {
              const { n, label: signLabel } = data.houses[sign]!;
              const label = houseLabel(c, n);
              const title = n === 10 ? c.chartHouseTitle : label;
              return (
                <button
                  key={sign}
                  type="button"
                  className="kundali-cell"
                  data-rising={n === 1}
                  aria-pressed={selected === title}
                  onClick={() => open(title)}
                  style={{ gridRow: row, gridColumn: col }}
                >
                  <span className="sign-name">{c[`chartShort${sign}`]}</span>
                  <small>{n}</small>
                  {n === 1 && <strong>{c.chartLagna}</strong>}
                  <span className="cell-planets">
                    {data.planets
                      .filter(({ house }) => house === n)
                      .map(({ key: p }) => (
                        <b
                          key={p}
                          data-active={
                            p === 'Venus' && selected === c.chartVenusTitle
                          }
                        >
                          {c[`chartAbbr${p}`]}
                        </b>
                      ))}
                  </span>
                  <span className="sr-only">
                    {title} · {signLabel}
                  </span>
                </button>
              );
            })}
            <div className="kundali-center">
              <b>{c.chartCenter}</b>
              <span>{c.chartLahiri}</span>
              <span>{c.chartWhole}</span>
            </div>
          </div>
          <p className="chart-help">{data.gridHelp}</p>
        </>
      ) : (placeholder ?? <EmptyState title={data?.missingBirthTime ? c.chartAddBirthTime : c.chartOtherLayout} />)}
      {data && <>
          <div className="chart-chips">
            {data.planets.map(({ key: p, name, house }) => (
              <Chip
                key={p}
                selected={
                  p === 'Venus' && (!selected || selected === c.chartVenusTitle)
                }
                onClick={() => open(p === 'Venus' ? c.chartVenusTitle : name)}
              >
                {name}{' '}
                <small>
                  {house === null ? c.chartAddBirthTime : ordinal(c, house)}
                </small>
              </Chip>
            ))}
          </div>
          <p className="chart-help">{c.chartTap}</p>
      </>}
    </Card>
  );
}
