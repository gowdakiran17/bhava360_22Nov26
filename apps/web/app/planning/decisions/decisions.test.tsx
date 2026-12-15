import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue, decisionsPremiumCatalogue } from '@bhava360/i18n';
import { Hub, NumberCheck } from './screens';

it.each(['en', 'kn', 'hi'] as const)('links house timing and keeps number checks gated in %s', locale => {
  const c = catalogue(locale);
  const render = (access: string) => renderToStaticMarkup(<Hub locale={locale} access={access} profileId="asha"
    href={path => path} datesHref={activity => '/planning/dates/range?activity=' + activity} />);
  const html = render('enabled');
  for (const activity of ['griha-pravesha', 'purchase', 'vehicle-purchase', 'joining-job']) {
    expect(html).toContain('href="/planning/dates/range?activity=' + activity + '"');
  }
  expect(html).toContain('href="/more/compatibility"');
  expect(html).toContain('href="/planning/decisions/mobile"');
  expect(html).not.toContain(c.comingSoon);
  expect(html).not.toContain(c.decisionsRecent);
  expect(html).toContain('href="/planning/decisions/house"');
  expect(render('off')).not.toContain('href="/planning/decisions/mobile"');
  expect(render('review')).not.toContain('href="/planning/decisions/vehicle"');
  const form = renderToStaticMarkup(<NumberCheck locale={locale} kind="mobile" profileId="asha" />);
  expect(form).toContain(decisionsPremiumCatalogue(locale).dpCheck);
  expect(form).toContain('value=""');
});
