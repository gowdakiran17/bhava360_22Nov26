import type { Copy, Display } from './display';

export function TithiDetails({ c, display }: { c: Copy; display: Display }) {
  return <div className="pan-tithi-body">
    <p>{c.figTithiMeaning}</p>
    <section className="pan-card">
      <h3>{c.homeV14KickTough}</h3>
      <p>{c.panKeepText}</p>
    </section>
    <dl className="pan-tithi-facts">
      <div><dt>{c.panEnds}</dt><dd>{display.sample ? [display.tithiTimes[1], display.tithiDates[1]].join(' · ') : display.tithiTimes[1]}</dd></div>
      <div><dt>{c.chartLiveNext}</dt><dd>{c.panNextTithiName}</dd></div>
    </dl>
    <div className="pan-date-quick">
      <span>{c.figTithiBasis}</span>
      {display.city && <span>{c.figCitySunrise.replace('{city}', display.city)}</span>}
    </div>
  </div>;
}
