import { useRef } from 'react';
import { ReportActions, useReportActions } from './actions';
import { AskMedallion, GlyphIcon, LifeLandscape } from '@bhava360/ui';
import { AiBadge, Badge } from './badges';
import { ReportAreaArt } from './area-art';
import { ReportActionIcon } from './action-icon';
import type { ReactNode } from 'react';
import { shiftArt, windowSlots, yearAreas, type ReportProps, type YearDisplay } from './display';

function Periods({ c, periods, note, sample }: Pick<ReportProps, 'c' | 'sample'> & Pick<YearDisplay, 'periods' | 'note'>) {
  const [first, second] = periods;
  return (
    <section className="reports-section">
      <h2>{c.reportsPeriods}</h2>
      <div className="reports-panel reports-periods">
        <div className="reports-ribbon">
          <strong>{first.planet}</strong>
          <strong>{second.planet}</strong>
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
          {[first.planet, second.planet, c.reportsMarkers].map((label, index) => (
            <li key={index}>{label}</li>
          ))}
        </ul>
        {periods.map(({ label, planet, title, dates, copy }) => (
          <article key={label} className="reports-period">
            <div className="reports-kicker">
              {label} · {planet}
            </div>
            <h3>{title}</h3>
            <strong className="reports-date">{dates}</strong>
            {copy && <p>{copy}</p>}
          </article>
        ))}
        <p className="reports-period-note">
          {sample && <AiBadge label={c.aiBadge} />} {note}
        </p>
      </div>
    </section>
  );
}

export function YearAhead({
  c,
  localized,
  display,
  sample,
  status,
  profileId,
}: ReportProps & { display: YearDisplay; status?: ReactNode; profileId?: string }) {
  const content = useRef<HTMLElement>(null);
  const actions = useReportActions(c, content);
  const ask = new URL(localized('/ask'), 'https://local.invalid');
  ask.searchParams.set('question', c.reportLiveAskYear);
  return (
    <div className="reports-content reports-year">
      <header className="reports-toolbar">
        <a className="reports-control" href={localized('/more/reports')}>
          <GlyphIcon name="back" size={16} />
          {c.reportsReports}
        </a>
        {!status && <>
          <button type="button" className="reports-control" aria-label={c.reportsShare} onClick={actions.show}>
            <ReportActionIcon kind="share" size={19} />
          </button>
          <button type="button" className="reports-control" aria-label={c.reportsPDF} onClick={actions.print}>
            <ReportActionIcon kind="pdf" size={19} />
          </button>
        </>}
      </header>

      {status && <><h1 className="sr-only">{c.reportsYear}</h1>{status}</>}
      {!status && <>
        {display.addBirthTime && <a className="reports-control" href={localized('/more/me/family')}>{c.reportLiveNeedsTime}</a>}
        <article ref={content}>
          <section className="reports-cover reports-panel">
            <div className="reports-cover-top">
              <div>
                <div className="reports-badges">
                  <span className="reports-kicker">{c.reportsYear}</span>
                  <Badge>{c.reportsVedic}</Badge>
                </div>
                <h1>
                  {display.year + ' '}<em>{display.forName}</em>
                </h1>
                <p>{display.chart}</p>
              </div>
              <LifeLandscape />
            </div>
            <div className="reports-byline">
              {sample && <AiBadge label={c.aiBadge} />}
              <p>{display.byline}</p>
            </div>
          </section>

          <section className="reports-panel reports-summary">
            <h2>
              {c.reportsShort} {display.summary.ai && <AiBadge label={c.aiBadge} />}
            </h2>
            <ul className="reports-checklist">
              {display.summary.lines.map((copy) => (
                <li key={copy}>
                  <GlyphIcon name="check2" size={12} />
                  <span>{copy}</span>
                </li>
              ))}
            </ul>
          </section>

          <Periods c={c} periods={display.periods} note={display.note} sample={sample} />

          <section className="reports-section">
            <h2>{c.reportsShifts}</h2>
            <div className="reports-panel reports-list">
              {display.shifts.map(({ title, date, copy }, index) => (
                <article className="reports-line-item" key={index}>
                  <span className="reports-art reports-art-small" data-tone={shiftArt[index % shiftArt.length].tone}>
                    <GlyphIcon name={shiftArt[index % shiftArt.length].icon} size={20} />
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <Badge tone="date">{date}</Badge>
                    {copy && <p>{copy}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="reports-section">
            <h2>{c.figMonthByMonth}</h2>
            <div className="reports-panel reports-list">
              {display.windows.map(({ months, title, date, copy }, index) => (
                <article
                  className="reports-line-item reports-key-month"
                  key={index}
                >
                  <span className="reports-month-tile" data-month={windowSlots[index]}>
                    {months}
                    <small>{display.year}</small>
                  </span>
                  <div>
                    <h3>{title}</h3>
                    <strong className="reports-date">
                      {date}
                    </strong>
                    {copy && <p>{copy}</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="reports-section">
            <h2>{c.reportsAreas}</h2>
            <div className="reports-stack">
              {yearAreas.map(({ title, art }, index) => (
                <article className="reports-panel reports-area" key={title}>
                  <header>
                    <span className="reports-art reports-art-small" data-tone={art}>
                      <ReportAreaArt kind={art} />
                    </span>
                    <h3>{c[title]}</h3>
                    {display.areas[index].ai && <AiBadge label={c.aiBadge} />}
                  </header>
                  <p>{display.areas[index].text}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="reports-section">
            <h2>{c.reportsTips}{display.tips.ai && <> <AiBadge label={c.aiBadge} /></>}</h2>
            <ul className="reports-panel reports-checklist reports-tips">
              {display.tips.lines.map(
                (tip) => (
                  <li key={tip}>
                    <GlyphIcon name="check2" size={12} />
                    <span>{tip}</span>
                  </li>
                ),
              )}
            </ul>
          </section>

        </article>
        <ReportActions c={c} actions={actions} reportId="year-2027" profileId={profileId} />
        <a className="reports-panel reports-row reports-ask" href={ask.pathname + ask.search}>
          <AskMedallion />
          <span>
            <strong>{c.reportsAsk}</strong>
            <span>{c.reportLiveAskYear}</span>
          </span>
          <span className="reports-send">
            <ReportActionIcon kind="ask" size={17} />
          </span>
        </a>
      </>}
    </div>
  );
}
