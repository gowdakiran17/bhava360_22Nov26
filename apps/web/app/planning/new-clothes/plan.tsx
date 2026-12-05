import { AIBadge, GlyphIcon, Icon } from '@bhava360/ui';
import { ClothesIcon } from './icons';
import type { ClothesCopy, PlanDisplay } from './display';

export function ClothesPlan({ c, data, sample, openSoon, openDay, calendar }: {
  c: ClothesCopy;
  data: PlanDisplay;
  sample?: boolean;
  openSoon: () => void;
  calendar?: (reminder: boolean) => void;
  openDay?: (date: string) => void;
}) {
  return (
    <>
      <section className="clothes-card clothes-reading" aria-labelledby="clothes-reading-title">
        <header className="clothes-reading-header">
          <span className="clothes-shirt"><ClothesIcon name="shirt" size={22} /></span>
          <div>
            <p className="clothes-eyebrow">{data.date}</p>
            <h2 id="clothes-reading-title">{data.title}</h2>
          </div>
          {data.verdict && <span className="clothes-good-day">
            <Icon name={sample ? 'Supportive' : 'clock'} size={14} />{data.verdict}
          </span>}
        </header>
        {data.windows.map(({ id, label, time, description }) => (
          <div className="clothes-window" key={id ?? label}>
            <div><h3>{label}</h3><strong>{time}</strong></div>
            {description && <p>{description}</p>}
          </div>
        ))}
        <p className="clothes-reading-note"><strong>{c.clothesWhy}</strong> {data.note}</p>
      </section>

      <section className="clothes-next" aria-labelledby="clothes-next-title">
        <h2 id="clothes-next-title">{data.upcomingTitle}</h2>
        <ul>
          {data.upcoming.map(({ weekday, date, day, reading, detail }, index) => (
            <li key={date ?? index}>
              <button type="button" className="clothes-card clothes-next-day" aria-haspopup={!date || !openDay ? 'dialog' : undefined} onClick={date && openDay ? () => openDay(date) : openSoon}>
                <time dateTime={date}><span>{weekday}</span><b>{day}</b></time>
                <span><strong>{reading}</strong>{detail && <span>{detail}</span>}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {(sample || calendar) && <div className="clothes-actions">
        <button type="button" className="clothes-primary" aria-haspopup={sample ? "dialog" : undefined} onClick={calendar ? () => calendar(false) : openSoon}>
          <ClothesIcon name="calendar" size={17} />{c.askAddCalendar}
        </button>
        <button type="button" className="clothes-secondary" aria-haspopup={sample ? "dialog" : undefined} onClick={calendar ? () => calendar(true) : openSoon}>
          <GlyphIcon name="bell" size={17} />{c.clothesRemind}
        </button>
      </div>}

      {sample && <button type="button" className="clothes-card clothes-ask" aria-haspopup="dialog" onClick={openSoon}>
        <span>
          <strong>{c.clothesAsk} <AIBadge label={c.aiBadge} /></strong>
          <span>{c.clothesAskPrompt}</span>
        </span>
        <span className="clothes-primary clothes-send"><ClothesIcon name="send" size={17} /></span>
      </button>}
    </>
  );
}
