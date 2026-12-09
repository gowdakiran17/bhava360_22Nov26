import { GlyphIcon } from '@bhava360/ui';
import type { ReportProps } from './display';

export type Availability = 'ready' | 'preparing' | 'later';

export function ReportStatus({ c, localized, availability, careerReady, year }: Pick<ReportProps, 'c' | 'localized'> & {
  availability: Availability;
  careerReady: boolean;
  year: string;
}) {
  const labels = { ready: c.reportsReady, preparing: c.figReportPreparing, later: c.figReportLater };
  return <section className="reports-section" aria-label={c.figReportStatus}>
    <h2>{c.figReportStatus}</h2>
    <div className="reports-panel reports-stack">
      <a className="reports-row" href={localized('/more/reports/career')}>
        <span><strong>{c.homeV14AreaWork}</strong><br />{careerReady ? c.figReportReady : c.figReportLater}</span>
        <span>{careerReady ? c.reportsReady : c.figReportLater}</span>
        <GlyphIcon name="chev" size={14} />
      </a>
      <div className="reports-row">
        <strong>{c.figReportYear.replace('{year}', year)}</strong>
        <span>{labels[availability]}</span>
      </div>
      <div className="reports-row">
        <strong>{c.figReportMarriage}</strong>
        <span>{c.figReportLater}</span>
      </div>
    </div>
  </section>;
}
