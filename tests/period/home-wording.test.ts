import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parse } from 'yaml';
import { message } from '../../packages/interpretation/src/period-copy';
import { lintText } from '../../scripts/period-copy-lint';
import { locales, type Locale } from '../../scripts/period-views';

const source = parse(readFileSync('kb/modules/home/copy.yaml', 'utf8')).messages as
  Record<string, Record<Locale, string>>;
const slots = (text: string) => (text.match(/\{[^{}]+\}/gu) ?? []).sort();

it.each(locales)('renders Home copy with the original template slots in %s', (locale) => {
  for (const [id, translations] of Object.entries(source)) {
    const text = message('modules/home/copy.yaml#messages/' + id, locale);
    expect(slots(text), id).toEqual(slots(translations[locale]));
    expect(lintText(locale, text), id).toEqual([]);
  }
});
