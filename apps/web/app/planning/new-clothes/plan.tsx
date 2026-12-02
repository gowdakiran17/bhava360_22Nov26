import { AIBadge, GlyphIcon, Icon } from '@bhava360/ui';
import { ClothesIcon } from './icons';
import { planDays, type ClothesCopy } from './sample';

export function ClothesPlan({ c, openSoon }: { c: ClothesCopy; openSoon: () => void }) {
  const windows = [
    { star: c.clothesUttara, time: c.clothesUttaraTime, description: c.clothesHealth },
    { star: c.clothesHasta, time: c.clothesHastaTime, description: c.clothesSuccess },
  ];
  return (
    <>
      <section className="clothes-card clothes-reading" aria-labelledby="clothes-reading-title">
        <header className="clothes-reading-header">
          <span className="clothes-shirt"><ClothesIcon name="shirt" size={22} /></span>
          <div>
            <p className="clothes-eyebrow">{c.clothesToday}</p>
            <h2 id="clothes-reading-title">{c.clothesPlanTitle}</h2>
          </div>
          <span className="clothes-good-day">
            <Icon name="Supportive" size={14} />{c.clothesGoodDay}
          </span>
        </header>
        {windows.map(({ star, time, description }) => (
          <div className="clothes-window" key={star}>
            <div><h3>{star}</h3><strong>{time}</strong></div>
            <p>{description}</p>
          </div>
        ))}
        <p className="clothes-reading-note"><strong>{c.clothesWhy}</strong> {c.clothesWhyDetail}</p>
      </section>

      <section className="clothes-next" aria-labelledby="clothes-next-title">
        <h2 id="clothes-next-title">{c.clothesNext}</h2>
        <ul>
          {planDays(c).map(({ weekday, date, day, reading }) => (
            <li key={date}>
              <button type="button" className="clothes-card clothes-next-day" aria-haspopup="dialog" onClick={openSoon}>
                <time dateTime={date}><span>{weekday}</span><b>{day}</b></time>
                <span><strong>{reading}</strong><span>{c.clothesBothSupportive}</span></span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <div className="clothes-actions">
        <button type="button" className="clothes-primary" aria-haspopup="dialog" onClick={openSoon}>
          <ClothesIcon name="calendar" size={17} />{c.askAddCalendar}
        </button>
        <button type="button" className="clothes-secondary" aria-haspopup="dialog" onClick={openSoon}>
          <GlyphIcon name="bell" size={17} />{c.clothesRemind}
        </button>
      </div>

      <button type="button" className="clothes-card clothes-ask" aria-haspopup="dialog" onClick={openSoon}>
        <span>
          <strong>{c.clothesAsk} <AIBadge label={c.aiBadge} /></strong>
          <span>{c.clothesAskPrompt}</span>
        </span>
        <span className="clothes-primary clothes-send"><ClothesIcon name="send" size={17} /></span>
      </button>
    </>
  );
}
