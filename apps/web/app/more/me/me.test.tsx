import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue, type Locale } from '@bhava360/i18n';
import { ThemeProvider } from '@bhava360/ui';
import { describe, expect, it, vi } from 'vitest';
import { BirthForm } from './birth-form';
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

it.each(['en', 'kn', 'hi'] as const)('prefills saved birth details and localized hints in %s', locale => {
  const c = catalogue(locale);
  const city = { en: 'Bengaluru', kn: 'ಬೆಂಗಳೂರು', hi: 'बेंगलुरु' }[locale];
  const html = renderToStaticMarkup(<BirthForm profile={{
    id: 'asha', local_date: '1999-01-20', local_time: '14:00:00', time_precision: 'known',
  }} savedCity={city} locale={locale} onSave={() => {}} />);
  for (const text of ['20/01/1999', '14:00', city, c.meBirthDateHint, c.meBirthClockHint]) {
    expect(html).toContain(text);
  }
});
