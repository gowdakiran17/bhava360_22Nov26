import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, type Locale } from '@bhava360/i18n';
import { ThemeProvider } from '@bhava360/ui';
import { describe, expect, it, vi } from 'vitest';
import { BirthForm, birthPreviewRequest } from './birth-form';
import { Me } from './me';
import { SampleMe } from '../../dev/gallery/account-samples';

vi.mock('next/navigation', () => ({
  usePathname: () => '/more/me',
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));

function renderMe(locale: Locale = 'en') {
  return renderToStaticMarkup(
    <ThemeProvider><SampleMe locale={locale} /></ThemeProvider>,
  );
}

describe('Me', () => {
  it('renders the approved Asha sample and every section', () => {
    const html = renderMe();
    for (const text of [
      'Me', 'Asha', 'Born 20 Jan 1999 · 2:00 PM · Bengaluru', 'Taurus rising',
      'Moon in Aquarius', 'Shatabhisha star', 'Edit birth details',
      'About you', '✦ AI', 'Jupiter–Mars', 'until 4 Sep 2027',
      'Profiles', '3 of 5', 'Ravi', 'Meera', 'Switch profile', 'Saved',
      'Reminders', 'Language', 'Theme', '4 of 5 free questions left',
      'Privacy and data', 'Sign out',
      'Signed in as asha.sample@example.com', 'Guidance for reflection, not a guarantee.',
    ]) expect(html).toContain(text);
    expect(html).not.toContain('SAMPLE');
    expect(html).not.toContain('Sample wording');
    expect(html).not.toContain('type="date"');
  });

  it('renders the approved switch defaults and hides the technical row', () => {
    const html = renderMe();
    for (const name of ['Today for you', 'Good-time reminders', 'Weekly outlook']) {
      expect(html).toContain(`role="switch" aria-checked="true" aria-label="${name}"`);
    }
    for (const name of ['Festival reminders', 'Improve answers with my questions']) {
      expect(html).toContain(`role="switch" aria-checked="false" aria-label="${name}"`);
    }
    expect(html).not.toContain(catalogue('en').meTechnical);
  });

  it.each(['en', 'kn', 'hi'] as const)('uses the active profile data in %s', locale => {
    const c = catalogue(locale);
    const profiles = ['Asha', 'Ravi'].map(name => ({
      id: name, name, avatar: name.toLowerCase(), relation: c.peopleSelf, birth: name, detail: name,
    }));
    for (const profile of profiles) {
      const html = renderToStaticMarkup(<ThemeProvider>
        <Me locale={locale} profiles={profiles} active={profile.id} status="ready" retry={() => {}}
          select={() => {}} changeLocale={() => {}} live={{
            rising: profile.name, reading: c.meLaneRetry, usage: { used: 2, limit: 5, resetAt: '2026-12-06T18:30:00Z' },
            consent: true, toggleConsent: async () => {}, clear: async () => {},
          }} />
      </ThemeProvider>);
      expect(html).toContain(c.meLaneClear);
      for (const name of ['privacy', 'terms']) {
        expect(html).toContain(`href="/${name}?lang=${locale}&amp;from=settings"`);
      }
      expect(html).toContain(c.meLaneReminders);
      expect(html).toContain(c.meLaneQuestions.replace('{used}', '2').replace('{limit}', '5'));
      expect(html).not.toContain(c.comingSoon);
      expect(html).not.toContain(c.meAboutReading);
    }
  });

  it.each(['en', 'kn', 'hi'] as const)('links to the legal pages in the %s sample', locale => {
    const html = renderMe(locale);
    for (const name of ['privacy', 'terms']) {
      expect(html).toContain(`href="/${name}?lang=${locale}&amp;from=settings"`);
    }
  });

  it('links to More and Ask, with More current', () => {
    const html = renderMe();
    expect(html).toContain('href="/more" aria-label="Back"');
    expect(html).toContain('href="/ask" aria-label="Ask Bhava AI"');
    expect(html).toContain('href="/more" aria-current="page"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it.each(['kn', 'hi'] as const)('renders the localized %s view and document region', (locale) => {
    const html = renderMe(locale);
    expect(html).toContain(`class="phone-shell me-shell" lang="${locale}"`);
    expect(html).toContain(catalogue(locale).meAboutReading);
    expect(html).toContain(catalogue(locale).mePrivacyConsent);
  });
});

it.each(['en', 'kn', 'hi'] as const)('prefills saved birth pickers in %s', locale => {
  const c = catalogue(locale);
  const city = { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' }[locale];
  const html = renderToStaticMarkup(<BirthForm profile={{
    id: 'asha', display_name: 'Asha', local_date: '1999-01-20', local_time: '14:00:00', time_precision: 'known',
  }} savedCity={city} locale={locale} onSave={() => {}} />);
  for (const text of [city, c.peopleDay, c.peopleMonth, c.peopleYear, c.peopleHour, c.peopleMinute]) {
    expect(html).toContain(text);
  }
  expect([...html.matchAll(/<option value="([^"]*)" selected=""/g)].map(match => match[1]))
    .toEqual(locale === 'en' ? ['20', '1', '1999', '2', '0', 'PM'] : ['20', '1', '1999', '14', '0']);
  expect(html.includes(c.peopleMeridiem)).toBe(locale === 'en');
});

it.each(['baby-names', 'compatibility'] as const)('renders shared %s preview controls and starts blocked', endpoint => {
  const c = catalogue('en');
  const html = renderToStaticMarkup(<BirthForm locale="en" preview={{ endpoint, onResult: vi.fn() }} />);
  for (const label of [c.peopleDay, c.peopleMonth, c.peopleYear, c.peopleHour, c.peopleMinute, c.peopleMeridiem]) {
    expect(html).toContain('<label class="people-select"><span>' + label + '</span><select>');
  }
  expect(html).toContain('<fieldset class="people-birth-fieldset">');
  expect(html).toContain('<label class="people-consent"><input type="checkbox"/><span>' + c.birthPreviewPermission);
  expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/);
  expect(html).toContain(c.birthPreviewSubmit);
  expect(html).not.toContain(c.meLaneSave);
  expect(html.includes('value="unknown"')).toBe(endpoint === 'baby-names');

  const css = readFileSync(new URL('./birth-fields.css', import.meta.url), 'utf8');
  expect(css.match(/\.people-birth-fieldset\s*\{([^}]*)\}/)?.[1]).toMatch(/border:\s*0/);
  expect(css.match(/\.people-consent\s*\{([^}]*)\}/)?.[1]).toMatch(/grid-template-columns:\s*44px 1fr/);
});

it.each(['baby-names', 'compatibility'] as const)('requires place, permission and time for a known-time %s preview', endpoint => {
  const place = { place_id: 'bengaluru' };
  const input = { date: '1999-01-20', time: '14:00', precision: 'known' as const, place, permission: true };

  expect(birthPreviewRequest(endpoint, 'en', { ...input, place: undefined })).toBeUndefined();
  expect(birthPreviewRequest(endpoint, 'en', { ...input, permission: false })).toBeUndefined();
  expect(birthPreviewRequest(endpoint, 'en', { ...input, time: undefined })).toBeUndefined();
  expect(birthPreviewRequest(endpoint, 'en', input)).toEqual({
    path: endpoint + '?lang=en',
    method: 'POST',
    body: { local_date: input.date, local_time: input.time, permission: true, ...place },
  });
  if (endpoint === 'baby-names') {
    expect(birthPreviewRequest(endpoint, 'en', { ...input, precision: 'unknown', time: undefined })?.body)
      .toEqual({ local_date: input.date, permission: true, ...place });
  }
});
