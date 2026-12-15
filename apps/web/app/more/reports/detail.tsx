import { useRef, type ReactNode } from 'react';
import { GlyphIcon, LifeLandscape } from '@bhava360/ui';
import type { AreaReportDTO, ReportKind } from '../../../../api/src/consumer/reports-areas';
import { ReportActions, useReportActions } from './actions';
import { Badge } from './badges';
import { formatters, hubAreas, type ReportProps } from './display';
import type { Locale } from '@bhava360/i18n';

export function ReportDetail({ c, localized, locale, kind, data, status, sample }: ReportProps & {
  locale: Locale;
  kind: ReportKind;
  data: AreaReportDTO | null;
  status?: ReactNode;
}) {
  const content = useRef<HTMLElement>(null);
  const actions = useReportActions(c, content);
  const area = hubAreas.find(area => area.slug === kind);
  const title = area ? c[area.title] : kind === 'numerology' ? c.reportsProfile : c.reportsWesternTitle;
  const sampleText = sample ? area ? c[area.teaser] : kind === 'numerology'
    ? c.reportsProfileCopy : c.reportsWesternCopy : undefined;
  const system = kind === 'numerology' ? c.reportLivePythagorean : kind === 'western' ? c.reportLiveWesternSystem : c.reportsVedic;
  const { date, monthStamp, number } = formatters(locale, data?.timeZone ?? 'UTC');
  const dated = (value: string | { month: string } | null) => typeof value === 'string'
    ? date(value) : value ? monthStamp(value.month) : '';
  const labels = {
    'life-path': c.reportLiveLifePath, birthday: c.reportLiveBirthday,
    sun: c.reportLiveSun, moon: c.reportLiveMoon, ascendant: c.reportLiveRising,
  };
  const unavailable = data?.reason === 'time' ? c.reportLiveNeedsTime
    : kind === 'numerology' && data?.reason === 'flag' ? c.reportLiveNumbersOff : c.reportLiveUnavailable;
  const birthTimeLink = <a className="reports-control" href={localized('/more/me/family')}>{c.reportLiveNeedsTime}</a>;
  return (
    <div className="reports-content reports-year">
      <header className="reports-toolbar">
        <a className="reports-control" href={localized('/more/reports')}>
          <GlyphIcon name="back" size={16} />
          {c.reportsReports}
        </a>
      </header>
      {status ? <><h1 className="sr-only">{title}</h1>{status}</> : <>
        <article ref={content}>
          <section className="reports-cover reports-panel">
            <div className="reports-cover-top">
              <div>
                <Badge>{system}</Badge>
                <h1>{title}</h1>
                {kind === 'western' && <p>{c.reportLiveWesternZodiacs}</p>}
              </div>
              <LifeLandscape />
            </div>
          </section>
          {!data?.feed ? (
            <div className="reports-panel reports-summary">
              {data?.reason === 'time' ? birthTimeLink : <p>{sampleText ?? unavailable}</p>}
            </div>
          ) : data.kind === 'numerology' || data.kind === 'western' ? (
            <section className="reports-section reports-stack">
              {data.feed.map(({ key, value, lines }) => (
                <article className="reports-panel reports-area" key={key}>
                  <h2>{labels[key]}{value != null && ' · ' + (typeof value === 'number' ? number(value) : value)}</h2>
                  {key === 'ascendant' && value == null ? birthTimeLink
                    : <p>{lines.join(' ') || c.reportLiveUnavailable}</p>}
                </article>
              ))}
            </section>
          ) : (
            <>
              <section className="reports-panel reports-summary">
                <h2>{c.reportLiveOverview}</h2>
                <p>{data.feed.overview}</p>
              </section>
              <section className="reports-section">
                <h2>{c.reportLiveChapter}</h2>
                <article className="reports-panel reports-periods">
                  {data.feed.chapter && <strong className="reports-date">
                    {[dated(data.feed.chapter.start), dated(data.feed.chapter.end)].filter(Boolean).join(' – ')}
                  </strong>}
                  <p>{data.feed.chapter?.text ?? c.reportLiveUnavailable}</p>
                </article>
              </section>
              <section className="reports-section">
                <h2>{c.reportLiveWindows}</h2>
                <div className="reports-panel reports-list">
                  {data.feed.windows.map(({ startUtc, endUtc, text }) => (
                    <article className="reports-line-item" key={startUtc}>
                      <div>
                        <strong className="reports-date">{date(startUtc)} – {date(new Date(Date.parse(endUtc) - 1).toISOString())}</strong>
                        <p>{text}</p>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
              <section className="reports-section reports-stack">
                <article className="reports-panel reports-area">
                  <h2>{c.reportLiveSupports}</h2><p>{data.feed.supports}</p>
                </article>
                <article className="reports-panel reports-area">
                  <h2>{c.reportLiveWatch}</h2><p>{data.feed.watch}</p>
                </article>
              </section>
              <section className="reports-section">
                <h2>{c.reportLiveActions}</h2>
                <ul className="reports-panel reports-checklist reports-tips">
                  {data.feed.actions.map(action => <li key={action}><GlyphIcon name="check2" size={12} />{action}</li>)}
                </ul>
              </section>
            </>
          )}
        </article>
        {data?.feed && <ReportActions c={c} actions={actions} reportId={kind} profileId={data.profileId} />}
      </>}
    </div>
  );
}
