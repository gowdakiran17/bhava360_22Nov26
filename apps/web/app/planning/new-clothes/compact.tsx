import { GlyphIcon } from '@bhava360/ui';
import { ClothesIcon } from './icons';
import { compactDay, sample, type ClothesCopy, type CompactView } from './sample';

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

export function CompactPanchang({ c, view, planHref, openSoon }: {
  c: ClothesCopy;
  view: CompactView;
  planHref: string;
  openSoon: () => void;
}) {
  const day = compactDay(c, view);
  return (
    <>
      <section className="clothes-date" aria-labelledby="clothes-date-title">
        <div>
          <h2 id="clothes-date-title"><time dateTime={sample[view].date}>{day.date}</time></h2>
          <p>{day.month} · {c.meBengaluru}</p>
        </div>
        <div className="clothes-date-controls">
          <button type="button" aria-label={c.clothesPreviousDay} aria-haspopup="dialog" onClick={openSoon}>
            <GlyphIcon name="back" size={17} />
          </button>
          <button type="button" aria-label={c.clothesNextDay} aria-haspopup="dialog" onClick={openSoon}>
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
      <FactGrid className="clothes-sky" facts={day.sky} />

      <section className="clothes-day-times" aria-labelledby="clothes-day-times-title">
        <h2 id="clothes-day-times-title">{c.clothesDayTimes}</h2>
        <dl className="clothes-card">
          {day.windows.map(({ label, tone, value }) => (
            <div key={label}>
              <dt className="clothes-eyebrow" data-tone={tone}>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
}
