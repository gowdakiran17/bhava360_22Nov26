import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { hubDisplay } from './display';
import { ReportStatus } from './preparing';

it('renders report status groups with localized copy and a career link', () => {
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const c = catalogue(locale);
    const html = renderToStaticMarkup(<ReportStatus c={c} localized={path => path}
      availability="preparing" careerReady year="2027" />);
    expect(html).toContain(c.figReportReady);
    expect(html).toContain(c.figReportPreparing);
    expect(html).toContain(c.figReportLater);
    expect(html).toContain('/more/reports/career');
    expect(hubDisplay(c, locale, 'Asha', null).availability).toBe('later');
  }
});
