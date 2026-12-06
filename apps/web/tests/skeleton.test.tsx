import { renderToStaticMarkup } from 'react-dom/server';
import { Skeleton } from '@bhava360/ui';
import { catalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';

it('shows visible loading copy immediately and retains the accessible section context', () => {
  const c = catalogue('en');
  const html = renderToStaticMarkup(<Skeleton locale="en" label={c.chartBirth} retry={() => {}} />);
  expect(html).toContain(c.loadingContent);
  expect(html).toContain('role="status" aria-label="' + c.chartBirth + '"');
  expect(html).not.toContain(c.homeLiveRetry);
});
