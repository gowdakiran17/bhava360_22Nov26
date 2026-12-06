import { catalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import { lintText } from '../../../../scripts/period-copy-lint';

it.each(['en', 'kn', 'hi'] as const)('has localized legal interface copy in %s', locale => {
  const strings = catalogue(locale);
  const english = catalogue('en');
  for (const key of ['legal.privacy', 'legal.terms', 'legal.adultConsent',
    'legal.birthConsent', 'legal.consentHint'] as const) {
    const copy = strings[key];
    if (locale !== 'en') expect(copy).not.toBe(english[key]);
    const rendered = copy.replace('{terms}', strings['legal.terms']).replace('{privacy}', strings['legal.privacy']);
    expect(lintText(locale, rendered)).toEqual([]);
    expect(rendered).not.toMatch(/\b(?:admin|database|endpoint|will|guaranteed|destined|doomed|your fate|urgent|hurry|loss)\b/iu);
  }
});
