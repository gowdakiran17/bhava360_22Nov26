import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, type Locale } from '@bhava360/i18n';
import { expect, it, vi } from 'vitest';
import { SampleCompatibility } from './sample-view';
import { resolveBirth } from '../../../../../packages/core/src';
import { compatibilityPeople } from '../../../../../tests/compatibility/fixtures';
import { CompatibilityView } from './compatibility-view';
import { liveCompatibilityContent } from './live-content';
import { BandDetail, Gana } from './gana';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const en = catalogue('en');

function renderCompatibility(locale: Locale = 'en') {
  return renderToStaticMarkup(<SampleCompatibility locale={locale} />);
}

it('renders the frozen pair and all approved sections in order', () => {
  const html = renderCompatibility();
  expect(html).toContain('Match for <em>Asha &amp; Ravi</em>');
  expect(html).toContain('20 Jan 1999 · 2:00 PM · Bengaluru');
  expect(html).toContain('14 Mar 1996 · 7:30 AM · Mysuru');
  expect(html).toContain('Moon in Aquarius · Shatabhisha');
  expect(html).toContain('Moon in Sagittarius · Purva Ashadha');
  expect(html).not.toContain('7:15 AM');

  let position = html.indexOf(en.compatChangeProfiles);
  for (const text of [
    en.compatMatch, en.compatVedic, en.compatMars, en.compatWesternHeading,
    en.compatLifePair, en.compatHelp, 'Ask about Asha &amp; Ravi',
    en.moreTechnical, en.compatFooter,
  ]) {
    const next = html.indexOf(text, position + 1);
    expect(next, text).toBeGreaterThan(position);
    position = next;
  }
  expect(html).toContain('href="/more" aria-current="page"');
});

it('uses only named Vedic bands and includes eight actionable checks', () => {
  const html = renderCompatibility();
  const vedic = html.split('class="compat-card compat-checks"')[1].split('</section>')[0];
  expect(vedic.match(/class="compat-check"/g)).toHaveLength(8);
  expect(vedic.match(/Natural fit/g)).toHaveLength(3);
  expect(vedic.match(/Good fit/g)).toHaveLength(4);
  expect(vedic.match(/Needs care/g)).toHaveLength(1);
  expect(html).not.toMatch(/\b(?:points|not compatible)\b|\d\s*\/\s*\d|\d%|\bSAMPLE\b/i);
  expect(html).not.toContain('<input');
});

it('renders the complete approved Gana sheet with raw values locked', () => {
  const html = renderToStaticMarkup(<Gana c={en} onAction={() => {}} />);
  for (const text of [
    en.compatLooksAt, en.compatGanaAbout, en.compatNatures, en.compatAshaNature,
    en.compatRaviNature, en.compatAshaStar, en.compatRaviStar, en.compatMeaning,
    en.compatGanaMeaning, en.compatSoftens, en.compatTry, en.compatAskThis,
    en.compatSaveNotes, en.compatRawGana, en.meAdminOnly,
  ]) expect(html).toContain(text);
  expect(html).toContain('role="group" aria-label="Raw values and the Gana table"');
  expect(html.match(/<button/g)).toHaveLength(2);
});

it.each(['en', 'kn', 'hi'] as const)('renders the %s catalogue without requests', (locale) => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    const html = renderCompatibility(locale);
    expect(html).toContain(`class="phone-shell compat-shell" lang="${locale}"`);
    expect(html).toContain(catalogue(locale).compatOverview);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

it.each(['en', 'kn', 'hi'] as const)('renders only available signed-in content and band details in %s', (locale) => {
  const c = catalogue(locale);
  const person = (index: 0 | 1) => {
    const { name, city, date, time } = compatibilityPeople[index];
    const timeZone = 'Asia/Kolkata';
    return {
      id: name, name, city, timeZone, birthInstantUtc: resolveBirth(date, time, timeZone),
      timePrecision: index ? 'unknown' as const : 'known' as const, birthStar: null,
    };
  };
  const content = liveCompatibilityContent({
    profileId: 'Asha', localDate: '2027-01-08', partners: [person(0), person(1)], feed: null,
  }, locale);
  const html = renderToStaticMarkup(<CompatibilityView locale={locale} content={content} />);
  expect(html).toContain(c.compatBirthTimeNeeded.replace('{pair}', 'Ravi'));
  expect(html).not.toContain(c.comingSoon);
  expect(html).not.toContain(c.compatWesternHeading);
  expect(html).not.toContain(c.compatLifePair);
  expect(html).not.toContain(c.compatHelp);

  const panel = renderToStaticMarkup(<BandDetail band={{ label: c.compatCare, tone: 'care' }} summary={c.compatBandCareLine} />);
  expect(panel).toContain(c.compatCare);
  expect(panel).toContain(c.compatBandCareLine);
  expect(panel).not.toContain(c.compatRawGana);
});
