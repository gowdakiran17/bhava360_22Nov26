import { useState } from 'react';
import { downloadCalendar } from '../../ask/calendar';
import { addSaved } from '../../saved/store';
import { GlyphIcon } from '@bhava360/ui';
import { catalogue, type Locale } from '@bhava360/i18n';
import type { DatesDTO } from '../../../../api/src/consumer/dates';
import { civilDate } from '../live-profile';
import { dateTone, windowTime, type ResultDay } from './live-results';
import type { Copy } from './sample';

export function Orb({ sample = true, initial }: { sample?: boolean; initial?: string }) {
  return <span className="dates-orb" aria-hidden="true">{sample ? <GlyphIcon name="spark" size={20} /> : initial}</span>;
}

export function DateDetails({ c, onUnavailable }: { c: Copy; onUnavailable: (title: string) => void }) {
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
      <button className="dates-pill dates-primary" type="button" onClick={() => onUnavailable(c.datesAddPlanner)}><GlyphIcon name="calday" size={16} />{c.datesAddPlanner}</button>
      <button className="dates-pill" type="button" onClick={() => onUnavailable(c.datesShare)}><GlyphIcon name="share" size={16} />{c.datesShare}</button>
    </div>
  </>;
}

export function LiveDateDetails({ locale, day, data, title }: {
  locale: Locale; day: ResultDay; data: DatesDTO; title: string;
}) {
  const c = catalogue(locale);
  const [status, setStatus] = useState('');
  const date = civilDate(locale, day.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const lines = (field: 'why' | 'keepFree') => day.windows.flatMap(window => {
    const line = window[field];
    return line ? [{ time: windowTime(window, locale, data.timeZone), line }] : [];
  });
  const windows = day.windows.map(window => ({
    startUtc: new Date(window.startLocal).toISOString(),
    endUtc: new Date(window.endLocal).toISOString(),
  }));
  const preferred = windows[Math.max(0, day.windows.findIndex(window => window.why))];
  const id = JSON.stringify([data.activity, day.date, data.partnerId]);
  const save = () => setStatus(addSaved('date', data.profileId, {
    id, title, date: day.date, windows,
  }) ? c.dsSaved : c.datesDeviceError);
  async function share() {
    try {
      await navigator.clipboard.writeText([title, date, data.city, ...day.windows.map(window =>
        [windowTime(window, locale, data.timeZone), window.localized_tone, window.user_text].join(' · '),
      )].join('\n'));
      setStatus(c.datesCopied);
    } catch {
      setStatus(c.datesDeviceError);
    }
  }

  return <>
    <section className="dates-detail-hero">
      <span className="dates-kicker">{title}</span>
      <h3>{date}</h3>
      <span className="dates-badge">{dateTone(data, day.date, c) ?? (day.windows.find(window => window.localized_tone === c.supportive) ?? day.windows.find(window => window.why) ?? day.windows[0]).localized_tone}</span>
    </section>
    <section className="dates-detail-panel">
      <h3 className="dates-kicker">{c.datesTimeWindows}</h3>
      <div className="dates-panel">
        {day.windows.map(window => <div className="dates-window" key={window.startLocal}>
          <b>{windowTime(window, locale, data.timeZone)}</b>
          <span>
            <strong>{window.localized_tone}</strong>
            {!window.why && !window.keepFree && <small>{window.user_text}</small>}
          </span>
        </div>)}
      </div>
    </section>
    {([[c.datesWhy, lines('why')], [c.datesKeepFree, lines('keepFree')]] as const).map(([heading, items]) =>
      items.length > 0 && <section className="dates-detail-panel" key={heading}>
        <h3 className="dates-kicker">{heading}</h3>
        <div className="dates-pair">{items.map(({ time, line }, index) =>
          <div key={index}><small>{time}</small><strong>{line}</strong></div>)}</div>
      </section>
    )}
    {data.feed?.aiLine && <section className="dates-detail-panel dates-ai">
      <h3 className="dates-kicker"><Orb />{c.datesAI}</h3><p>{data.feed.aiLine}</p>
    </section>}
    <section className="dates-detail-panel dates-custom">
      <header><h3 className="dates-kicker">{c.datesOnDay}</h3><span className="dates-outline">{c.datesOptional}</span></header>
      <p>{c.datesOnDayCopy}</p>
    </section>
    <div className="dates-pair dates-actions">
      <button className="dates-pill dates-primary" type="button" onClick={save}><GlyphIcon name="calday" size={16} />{c.datesAddPlanner}</button>
      <button className="dates-pill" type="button" onClick={save}><GlyphIcon name="bookmark" size={16} />{c.dsSave}</button>
      <button className="dates-pill" type="button" onClick={() => downloadCalendar(
        preferred, title, data.activity + '-' + preferred.startUtc,
      )}><GlyphIcon name="calday" size={16} />{c.askAddCalendar}</button>
      <button className="dates-pill" type="button" onClick={() => void share()}><GlyphIcon name="share" size={16} />{c.datesShare}</button>
    </div>
    <p role="status">{status}</p>
  </>;
}
