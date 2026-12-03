import { AskMedallion, GlyphIcon, LifeLandscape } from '@bhava360/ui';
import { AiBadge, Badge } from './badges';
import { ReportAreaArt } from './area-art';
import { ReportActionIcon } from './action-icon';
import { keyMonths, shifts, yearAreas, type ReportProps } from './sample';

function Periods({ c }: Pick<ReportProps, 'c'>) {
  const periods = [
    {
      label: c.reportsNow,
      planet: c.reportsMars,
      title: c.reportsMarsTitle,
      dates: c.reportsMarsDates,
      copy: c.reportsMarsCopy,
    },
    {
      label: c.reportsRahuFrom,
      planet: c.reportsRahu,
      title: c.reportsRahuTitle,
      dates: c.reportsRahuDates,
      copy: c.reportsRahuCopy,
    },
  ];
  return (
    <section className="reports-section">
      <h2>{c.reportsPeriods}</h2>
      <div className="reports-panel reports-periods">
        <div className="reports-ribbon">
          <strong>{c.reportsMars}</strong>
          <strong>{c.reportsRahu}</strong>
          <span className="reports-marker" />
          <span className="reports-marker" />
          <span className="reports-marker" />
        </div>
        <div className="reports-months" aria-hidden="true">
          {c.reportsMonths.split(' ').map((month, index) => (
            <span key={index}>{month}</span>
          ))}
        </div>
        <ul className="reports-legend">
          {[c.reportsMars, c.reportsRahu, c.reportsMarkers].map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
        {periods.map(({ label, planet, title, dates, copy }) => (
          <article key={planet} className="reports-period">
            <div className="reports-kicker">
              {label} · {planet}
            </div>
            <h3>{title}</h3>
            <strong className="reports-date">{dates}</strong>
            <p>{copy}</p>
          </article>
        ))}
        <p className="reports-period-note">
          <AiBadge /> {c.reportsJupiterNote}
        </p>
      </div>
    </section>
  );
}

export function YearAhead({
  c,
  comingSoon,
  localized,
}: ReportProps & { localized: (path: string) => string }) {
  const share = () => comingSoon(c.reportsShare);
  const pdf = () => comingSoon(c.reportsPDF);
  return (
    <div className="reports-content reports-year">
      <header className="reports-toolbar">
        <a className="reports-control" href={localized('/more/reports')}>
          <GlyphIcon name="back" size={16} />
          {c.reportsReports}
        </a>
        <button
          type="button"
          className="reports-control"
          aria-label={c.reportsShare}
          onClick={share}
        >
          <ReportActionIcon kind="share" size={19} />
        </button>
        <button
          type="button"
          className="reports-control"
          aria-label={c.reportsPDF}
          onClick={pdf}
        >
          <ReportActionIcon kind="pdf" size={19} />
        </button>
      </header>

      <section className="reports-cover reports-panel">
        <div className="reports-cover-top">
          <div>
            <div className="reports-badges">
              <span className="reports-kicker">{c.reportsYear}</span>
              <Badge>{c.reportsVedic}</Badge>
            </div>
            <h1>
              2027 <em>{c.reportsForAsha}</em>
            </h1>
            <p>{c.reportsChart}</p>
          </div>
          <LifeLandscape />
        </div>
        <div className="reports-byline">
          <AiBadge />
          <p>{c.reportsByline}</p>
        </div>
      </section>

      <section className="reports-panel reports-summary">
        <h2>
          {c.reportsShort} <AiBadge />
        </h2>
        <ul className="reports-checklist">
          {[c.reportsShort1, c.reportsShort2, c.reportsShort3].map((copy) => (
            <li key={copy}>
              <GlyphIcon name="check2" size={12} />
              <span>{copy}</span>
            </li>
          ))}
        </ul>
      </section>

      <Periods c={c} />

      <section className="reports-section">
        <h2>{c.reportsShifts}</h2>
        <div className="reports-panel reports-list">
          {shifts.map(({ icon, tone, title, date, copy }) => (
            <article className="reports-line-item" key={title}>
              <span className="reports-art reports-art-small" data-tone={tone}>
                <GlyphIcon name={icon} size={20} />
              </span>
              <div>
                <h3>{c[title]}</h3>
                <Badge tone="date">{c[date]}</Badge>
                <p>{c[copy]}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="reports-section">
        <h2>{c.reportsKeyMonths}</h2>
        <div className="reports-panel reports-list">
          {keyMonths.map((index) => (
            <article
              className="reports-line-item reports-key-month"
              key={index}
            >
              <span className="reports-month-tile" data-month={index}>
                {c[`reportsMonth${index}`]}
                <small>2027</small>
              </span>
              <div>
                <h3>{c[`reportsKeyTitle${index}`]}</h3>
                <strong className="reports-date">
                  {c[`reportsKeyDate${index}`]}
                </strong>
                <p>{c[`reportsKeyCopy${index}`]}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="reports-section">
        <h2>{c.reportsAreas}</h2>
        <div className="reports-stack">
          {yearAreas.map(({ title, copy, art }) => (
            <article className="reports-panel reports-area" key={title}>
              <header>
                <span className="reports-art reports-art-small" data-tone={art}>
                  <ReportAreaArt kind={art} />
                </span>
                <h3>{c[title]}</h3>
                <AiBadge />
              </header>
              <p>{c[copy]}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="reports-section">
        <h2>{c.reportsTips}</h2>
        <ul className="reports-panel reports-checklist reports-tips">
          {[c.reportsTip1, c.reportsTip2, c.reportsTip3, c.reportsTip4].map(
            (tip) => (
              <li key={tip}>
                <GlyphIcon name="check2" size={12} />
                <span>{tip}</span>
              </li>
            ),
          )}
        </ul>
      </section>

      <div className="reports-panel reports-share">
        <div>
          <button type="button" className="reports-primary" onClick={share}>
            <ReportActionIcon kind="share" size={16} />
            {c.reportsShare}
          </button>
          <button type="button" className="reports-control" onClick={pdf}>
            <ReportActionIcon kind="pdf" size={16} />
            {c.reportsPDF}
          </button>
        </div>
        <p>{c.reportsDesign}</p>
      </div>
      <button
        className="reports-panel reports-row reports-ask"
        type="button"
        onClick={() => comingSoon(c.reportsAsk)}
      >
        <AskMedallion />
        <span>
          <strong>{c.reportsAsk}</strong> <AiBadge />
          <span>{c.reportsQuestion}</span>
        </span>
        <span className="reports-send">
          <ReportActionIcon kind="ask" size={17} />
        </span>
      </button>
    </div>
  );
}
