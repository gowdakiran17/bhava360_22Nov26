import { GlyphIcon } from '@bhava360/ui';
import { ClothesIcon } from './icons';
import type { ClothesCopy, CompactDisplay } from './display';

function FactGrid({ facts, className }: {
  facts: ReadonlyArray<{ label: string; value: string; detail?: string }>;
  className: string;
}) {
  return (
    <dl className={'clothes-fact-grid ' + className}>
      {facts.map(({ label, value, detail }) => (
        <div className="clothes-card" key={label}>
          <dt className="clothes-eyebrow">{label}</dt>
          <dd><strong>{value}</strong>{detail && <span>{detail}</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CompactPanchang({ c, day, planHref, openSoon, moveDay }: {
  c: ClothesCopy;
  day: CompactDisplay;
  planHref: string;
  openSoon: () => void;
  moveDay?: (offset: number) => void;
}) {
  return (
    <>
      <section className="clothes-date" aria-labelledby="clothes-date-title">
        <div>
          <h2 id="clothes-date-title"><time dateTime={day.localDate}>{day.date}</time></h2>
          <p>{day.month}{day.city ? ' · ' : ''}{day.city}</p>
        </div>
        <div className="clothes-date-controls">
          <button type="button" aria-label={c.clothesPreviousDay} aria-haspopup={moveDay ? undefined : 'dialog'} onClick={moveDay ? () => moveDay(-1) : openSoon}>
            <GlyphIcon name="back" size={17} />
          </button>
          <button type="button" aria-label={c.clothesNextDay} aria-haspopup={moveDay ? undefined : 'dialog'} onClick={moveDay ? () => moveDay(1) : openSoon}>
            <GlyphIcon name="chev" size={17} />
          </button>
        </div>
      </section>

      <a className="clothes-line" href={planHref}>
        <span className="clothes-shirt"><ClothesIcon name="shirt" size={22} /></span>
        <span><strong>{day.title}</strong><span>{day.summary}</span></span>
        <GlyphIcon name="chev" size={17} />
      </a>

      <FactGrid className="clothes-parts" facts={day.parts} />
      {day.sky.length > 0 && <FactGrid className="clothes-sky" facts={day.sky} />}

      {day.windows.length > 0 && <section className="clothes-day-times" aria-labelledby="clothes-day-times-title">
        <h2 id="clothes-day-times-title">{c.clothesDayTimes}</h2>
        <dl className="clothes-card">
          {day.windows.map(({ label, tone, value, detail }) => (
            <div key={label}>
              <dt className="clothes-eyebrow" data-tone={tone}>{label}</dt>
              <dd>{value}</dd>
              {detail && <dd className="clothes-time-note">{detail}</dd>}
            </div>
          ))}
        </dl>
      </section>}
    </>
  );
}
