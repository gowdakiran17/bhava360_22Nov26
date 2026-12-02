import { useState } from 'react';
import { Card, Chip, SegmentedControl, EmptyState } from '@bhava360/ui';
import { houses, planets, houseLabel, type Copy } from './sample';

export function Kundali({
  c,
  ready,
  open,
  selected,
}: {
  c: Copy;
  ready: boolean;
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
      {ready && layout === 'South' && division === 'D1' ? (
        <>
          <div className="kundali-grid" role="group" aria-label={c.chartCenter}>
            {houses.map(({ sign, n, row, col }) => {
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
                    {planets
                      .filter(([, house]) => house === n)
                      .map(([p]) => (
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
                    {title} · {c[`chart${sign}`]}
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
          <p className="chart-help">{c.chartGridHelp}</p>
          <div className="chart-chips">
            {planets.map(([p, n]) => (
              <Chip
                key={p}
                selected={
                  p === 'Venus' && (!selected || selected === c.chartVenusTitle)
                }
                onClick={() =>
                  open(p === 'Venus' ? c.chartVenusTitle : c[`chart${p}`])
                }
              >
                {c[`chart${p}`]} <small>{c[`chartOrdinal${n}`]}</small>
              </Chip>
            ))}
          </div>
          <p className="chart-help">{c.chartTap}</p>
        </>
      ) : (
        <EmptyState title={c.comingSoon} />
      )}
    </Card>
  );
}
