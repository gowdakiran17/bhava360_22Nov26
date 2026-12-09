import { useState } from 'react';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { PanchangDTO } from '../../../../../api/src/consumer/panchang';
import { localizedDateTime } from '../../../../lib/time-range';
import { civilDate } from '../../live-profile';

const planets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const;
type Planet = (typeof planets)[number];

type Windows = NonNullable<NonNullable<PanchangDTO['feed']>['windows']>;
type ExplorerDay = Pick<PanchangDTO, 'city' | 'localDate' | 'timeZone'> & {
  feed: { windows: Pick<Windows, 'hora' | 'choghadiya'> | null } | null;
};

export function horaRows(data: ExplorerDay, planet?: Planet) {
  const windows = data.feed?.windows;
  const choghadiya = [...(windows?.choghadiya?.day ?? []), ...(windows?.choghadiya?.night ?? [])];
  return (windows?.hora ?? []).flatMap(slot => {
    const lord = planets.find(name => name.toLowerCase() === slot.lord);
    if (!lord || (planet && planet !== lord)) return [];
    const rhythm = choghadiya.find(row => row.startUtc <= slot.startUtc && slot.startUtc < row.endUtc);
    return [{ ...slot, lord, rhythm: rhythm?.label }];
  });
}

export function HoraExplorer({ locale, days }: { locale: Locale; days: ExplorerDay[] }) {
  const c = catalogue(locale);
  const [planet, select] = useState<Planet>();
  return <section className="plus-group">
    <div className="plus-switch plus-explorer-planets" role="group" aria-label={c.plusHora}>
      {planets.map(name => <button key={name} type="button" aria-pressed={planet === name}
        onClick={() => select(current => current === name ? undefined : name)}>{c[`plus${name}`]}</button>)}
    </div>
    {days.map(data => {
      const time = localizedDateTime(locale, { timeZone: data.timeZone, hour: 'numeric', minute: '2-digit' });
      const rows = horaRows(data, planet);
      return <section key={data.localDate} className="plus-card plus-explorer-day">
        <h3>{civilDate(locale, data.localDate, { weekday: 'short', day: 'numeric', month: 'short' })} · {data.city}</h3>
        {rows.length ? <table className="plus-explorer-table">
          <thead><tr><th scope="col">{c.figHoraTime}</th><th scope="col">{c.plusHora}</th><th scope="col">{c.plusChoghadiya}</th></tr></thead>
          <tbody>{rows.map(row => {
            const rhythm = row.rhythm && ('plus' + row.rhythm[0].toUpperCase() + row.rhythm.slice(1)) as keyof typeof c;
            return <tr key={row.startUtc}><td>{time(new Date(row.startUtc))}</td><td>{c[`plus${row.lord}`]}</td>
              <td>{rhythm ? c[rhythm] : c.panNoData}</td></tr>;
          })}</tbody>
        </table> : <p>{c.panNoSchedule}</p>}
      </section>;
    })}
    <p>{c.comingSoon}</p>
    <p>{c.figHoraMoreSystems}</p>
  </section>;
}
