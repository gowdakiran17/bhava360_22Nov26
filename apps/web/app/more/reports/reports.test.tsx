import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { Skeleton } from '@bhava360/ui';
import { hubDisplay, yearDisplay } from './display';
import { catalogue } from '@bhava360/i18n';
import { Reports } from './reports';
import { sampleHub, sampleYear } from './sample';

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('lang=en'),
}));

const c = catalogue('en');

it('renders the All hub in order and links only the featured report', () => {
  const html = renderToStaticMarkup(<Reports locale="en" sample hub={sampleHub(c)} />);
  expect(html).toContain('href="/dev/gallery/reports/year-2027?lang=en"');
  expect(html).toContain('aria-pressed="true">All');
  expect(html).toContain('href="/more?lang=en" aria-current="page"');
  for (const title of [
    c.reportsCareer,
    c.reportsRelationships,
    c.reportsMoney,
    c.reportsHealth,
    c.reportsOther,
    c.reportsSaved,
  ]) {
    expect(html).toContain(title);
  }
  expect(html).not.toMatch(/<input|design review|20 Jan 1999/i);
});

it('renders the frozen Year Ahead without technical details and no best months', () => {
  const html = renderToStaticMarkup(<Reports locale="en" sample year={sampleYear(c)} />);
  expect(html).toContain('href="/dev/gallery/reports?lang=en"');
  for (const copy of [
    c.reportsMarsDates,
    c.reportsRahuDates,
    c.reportsHealthCopy,
  ]) {
    expect(html).toContain(copy);
  }
  expect(html).not.toContain(c.reportsTech);
  expect(html).not.toMatch(/best months|<input|20 Jan 1999/i);
});

it.each(['kn', 'hi'] as const)(
  'renders the hub and Year Ahead in %s',
  (locale) => {
    const local = catalogue(locale);
    expect(renderToStaticMarkup(<Reports locale={locale} sample hub={sampleHub(local)} />)).toContain(
      local.figReportIntro,
    );
    expect(renderToStaticMarkup(<Reports locale={locale} sample year={sampleYear(local)} />)).toContain(
      local.reportsShort1,
    );
  },
);

it.each(['en', 'kn', 'hi'] as const)('renders working report links and localized empty states in %s', (locale) => {
  const local = catalogue(locale);
  const report = renderToStaticMarkup(<Reports locale={locale} hub={sampleHub(local)} />);
  for (const path of ['career', 'love-marriage', 'money', 'health', 'western', 'numerology']) {
    expect(report).toContain('href="/more/reports/' + path + '?lang=' + locale + '"');
  }
  const unavailable = renderToStaticMarkup(<Reports locale={locale} kind="numerology" detail={{
    profileId: 'asha', localDate: '2026-12-03', timeZone: 'Asia/Kolkata',
    kind: 'numerology', reason: 'flag', feed: null,
  }} />);
  expect(unavailable).toContain(local.reportLiveNumbersOff);
  expect(report + unavailable).not.toMatch(/coming soon|\bsoon\b|more coming|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu);
});

const profile = { profileId: 'asha', timeZone: 'Asia/Kolkata', localDate: '2026-12-03' } as const;

it.each([
  ['career', c.reportsCareer],
  ['love-marriage', c.reportsRelationships],
  ['money', c.reportsMoney],
  ['health', c.reportsHealth],
] as const)('renders the %s overview, chapter, windows and actions', (kind, title) => {
  const text = c.reportLiveCareerAction;
  const html = renderToStaticMarkup(<Reports locale="en" kind={kind} detail={{
    ...profile, kind, reason: null, feed: {
      overview: text, supports: text, watch: c.reportLiveCareerWatch,
      chapter: { start: null, end: null, text },
      windows: [{ startUtc: '2026-12-03T00:00:00Z', endUtc: '2027-01-01T00:00:00Z', text }],
      actions: [text],
    },
  }} />);
  for (const label of [title, c.reportLiveChapter, c.reportLiveWindows, c.reportLiveActions, c.reportsShare]) {
    expect(html).toContain(label);
  }
  expect(html).not.toContain('✦');
});

it('renders Western placements and explains a missing rising sign', () => {
  const html = renderToStaticMarkup(<Reports locale="en" kind="western" detail={{
    ...profile, kind: 'western', reason: null, feed: [
      { key: 'sun', value: 'Capricorn', lines: [c.reportLiveCareerAction] },
      { key: 'moon', value: 'Aquarius', lines: [c.reportLiveCareerWatch] },
      { key: 'ascendant', value: null, lines: [] },
    ],
  }} />);
  expect(html).toContain(c.reportLiveWesternZodiacs);
  expect(html).toContain(c.reportLiveSun + ' · Capricorn');
  expect(html).toContain(c.reportLiveMoon + ' · Aquarius');
  expect(html).toContain(c.reportLiveNeedsTime);
});

it('shows a skeleton and hides report content while data is pending', () => {
  const status = <Skeleton label={c.reportsReports} />;
  for (const node of [
    <Reports locale="en" status={status} hub={hubDisplay(c, 'en', '', null)} />,
    <Reports locale="en" status={status} year={yearDisplay(c, 'en', '', null)} />,
    <Reports locale="en" status={status} kind="career" detail={null} />,
  ]) {
    const html = renderToStaticMarkup(node);
    expect(html).toContain('data-testid="Skeleton"');
    expect(html).not.toMatch(/reports-feature|reports-cover|coming soon/iu);
  }
});
