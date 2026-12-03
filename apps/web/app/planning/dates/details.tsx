import { GlyphIcon } from '@bhava360/ui';
import type { Copy } from './sample';

export function Orb() {
  return <span className="dates-orb" aria-hidden="true"><GlyphIcon name="spark" size={20} /></span>;
}

export function DateDetails({ c, comingSoon }: { c: Copy; comingSoon: (title: string) => void }) {
  const reasons = [
    [c.datesMoonStar, c.datesGentle],
    [c.datesLunarDay, c.datesBright],
    [c.datesWeekday, c.datesWednesday],
    [c.datesStarLink, c.datesFriend],
  ];
  const keepFree = [[c.datesRahu, '12:30 – 1:56 PM'], [c.datesYamaganda, '8:13 – 9:39 AM']];
  const windows = [
    ['9:39 – 10:36 AM', c.datesJupiter, c.datesJupiterCopy],
    ['2:24 – 3:22 PM', c.datesMoon, c.datesMoonCopy],
  ];
  return <>
    <section className="dates-detail-hero">
      <span className="dates-kicker">{c.datesForYou}</span>
      <h3>{c.datesDetailDay}</h3>
      <span className="dates-badge">{c.datesHarmonious}</span>
    </section>
    <section className="dates-detail-panel">
      <h3 className="dates-kicker">{c.datesTimeWindows}</h3>
      <div className="dates-panel">
        {windows.map(([time, title, copy]) => <div className="dates-window" key={time}><b>{time}</b><span><strong>{title}</strong><small>{copy}</small></span></div>)}
      </div>
    </section>
    {([[c.datesWhy, reasons], [c.datesKeepFree, keepFree]] as const).map(([title, items]) => (
      <section className="dates-detail-panel" key={title}>
        <h3 className="dates-kicker">{title}</h3>
        <div className="dates-pair">
          {items.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}
        </div>
      </section>
    ))}
    <section className="dates-detail-panel dates-ai">
      <h3 className="dates-kicker"><Orb />{c.datesAI}</h3><p>{c.datesReading}</p>
    </section>
    <section className="dates-detail-panel dates-custom">
      <header><h3 className="dates-kicker">{c.datesOnDay}</h3><span className="dates-outline">{c.datesOptional}</span></header>
      <ul><li>{c.datesKalasha}</li><li>{c.datesMilk}</li></ul>
      <p>{c.datesPriest}</p>
    </section>
    <div className="dates-row dates-rules">
      <span className="dates-icon"><GlyphIcon name="lockx" size={18} /></span>
      <span><strong>{c.datesRules}</strong><small>{c.datesRuleCategories}</small></span>
      <span className="dates-badge dates-outline">{c.datesAdmin}</span>
    </div>
    <div className="dates-pair dates-actions">
      <button className="dates-pill dates-primary" type="button" onClick={() => comingSoon(c.datesAddPlanner)}><GlyphIcon name="calday" size={16} />{c.datesAddPlanner}</button>
      <button className="dates-pill" type="button" onClick={() => comingSoon(c.datesShare)}><GlyphIcon name="share" size={16} />{c.datesShare}</button>
    </div>
  </>;
}
