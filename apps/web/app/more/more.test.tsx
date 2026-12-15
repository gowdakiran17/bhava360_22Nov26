import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { catalogue, type Locale } from '@bhava360/i18n';
import { ThemeProvider } from '@bhava360/ui';
import webPackage from '../../package.json';
import { Learn } from './learn/learn';
import { MoreHub } from './more';
import { SampleMore } from '../dev/gallery/account-samples';

vi.mock('next/navigation', () => ({
  usePathname: () => '/more',
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const c = catalogue('en');

function renderMore(locale: Locale) {
  return renderToStaticMarkup(
    <ThemeProvider>
      <SampleMore locale={locale} />
    </ThemeProvider>,
  );
}

it('renders the Asha sample, local navigation and mockup sections in order', () => {
  const html = renderMore('en');
  expect(html).toContain('<h1>More</h1>');
  expect(html).toContain('href="/ask" aria-label="Ask Bhava AI"');
  expect(html).toContain('href="/more/me"');
  expect(html).toContain('href="/more/compatibility"');
  expect(html.match(/href="\/more\/baby-names"/g)).toHaveLength(2);
  expect(html).toContain('href="/more/brands"');
  expect(html).toContain('href="/planning/festivals"');
  expect(html).toContain('href="/more/premium"');
  expect(html).toContain('href="/more/reports"');
  expect(html).toContain('href="/planning/panchang"');
  expect(html).toContain('href="/more" aria-current="page"');

  const ordered = [
    c.moreSampleName,
    c.moreProfileDescription,
    c.moreCompatibility,
    c.moreLaneCompatibility,
    c.compatOpen,
    c.moreNamesFeature,
    c.namesFind,
    c.moreBrandsExplore,
    c.moreExplore,
    c.morePanchang,
    c.namesTitle,
    c.moreReports,
    c.moreLearn,
    c.moreFestivals,
    c.moreOtherSystems,
    c.moreNumerology,
    c.moreWestern,
    c.moreSystemsNote,
    c.settingsLanguage,
    c.settingsAppearance,
    c.moreSupport,
    c.moreHelp,
    c.moreAbout,
    c.footer,
  ];
  let position = -1;
  for (const label of ordered) {
    const next = html.indexOf('>' + label + '<', position + 1);
    expect(next, label).toBeGreaterThan(position);
    position = next;
  }
  expect(html).not.toContain('MADE-UP PERSON');
  expect(html).not.toContain('Sample for a made-up person.');
});

it('retains every tile status and hides the technical row', () => {
  const html = renderMore('en');
  expect(
    html.match(/class="more-status" data-tone="open">Open</g),
  ).toHaveLength(4);
  expect(html).toContain('href="/more/learn"');
  expect(html).not.toContain(c.comingSoon);
  expect(
    html.match(/class="more-status" data-tone="phase">Phase one</g),
  ).toHaveLength(2);
  expect(html).not.toContain(c.moreTechnical);
  for (const label of [
    c.morePanchangDescription,
    c.moreReportsDescription,
    c.moreLearnDescription,
    c.moreFestivalsDescription,
    c.moreNumerologyDescription,
    c.moreWesternDescription,
    c.moreHelpDescription,
    c.moreLaneVersion.replace('{version}', webPackage.version),
  ]) {
    expect(html).toContain(label);
  }
});

it.each(['en', 'kn', 'hi'] as const)(
  'renders %s with preferences and makes no fetch',
  (locale) => {
    const fetch = vi.spyOn(globalThis, 'fetch');
    try {
      const local = catalogue(locale);
      const html = renderMore(locale);
      expect(html).toMatch(
        new RegExp('<button[^>]* aria-pressed="true"[^>]*>' +
          local[{ en: 'english', kn: 'kannada', hi: 'hindi' }[locale] as 'english' | 'kannada' | 'hindi'] + '</button>'),
      );
      expect(html).toContain(local.moreSampleName);
      expect(html).toContain(
        'role="radiogroup" aria-label="' + local.settingsAppearance + '"',
      );
      expect(html).toContain(local.themeSystem);
      expect(html).toContain(local.themeLight);
      expect(html).toContain(local.themeDark);
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  },
);

it.each(['en', 'kn', 'hi'] as const)('renders the %s glossary on the server', locale => {
  const html = renderToStaticMarkup(<Learn locale={locale} />);
  const local = catalogue(locale);
  for (const title of [local.moreLearn, local.learnChartTravel, local.moreLanePlanets, local.moreLaneSigns, local.moreLaneHouses, local.moreLaneNakshatras])
    expect(html).toContain(title);
  for (const meaning of [local.moreLearnLagna, local.moreLearnDasha, local.moreLearnNavamsa, local.chartPlanetThemeMars])
    expect(html).toContain(meaning);
  expect(html).toContain('aria-current="page"');
  expect(html.match(/<dt>/g)).toHaveLength(67);
});

it.each(['en', 'kn', 'hi'] as const)('shows language feedback while the account loads in %s', locale => {
  const pendingLocale = locale === 'kn' ? 'hi' : 'kn';
  const html = renderToStaticMarkup(
    <ThemeProvider>
      <MoreHub locale={locale} status="loading" pendingLocale={pendingLocale}
        changeLocale={() => {}} retry={() => {}} />
    </ThemeProvider>,
  );
  expect(html).toContain(catalogue(locale).changingLanguage);
  const pendingLabel = catalogue(locale)[pendingLocale === 'hi' ? 'hindi' : 'kannada'];
  expect(html).toMatch(new RegExp('<button[^>]* aria-pressed="true"[^>]*>' + pendingLabel + '</button>'));
});
