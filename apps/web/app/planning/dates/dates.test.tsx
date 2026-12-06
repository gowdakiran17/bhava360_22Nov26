import { renderToStaticMarkup } from 'react-dom/server';
import { catalogue } from '@bhava360/i18n';
import { describe, expect, it } from 'vitest';
import { Dates } from './dates';
import * as fixtures from './sample';
const { firstFood, profiles, results } = fixtures;

describe('Good dates', () => {
  it('links the approved events and saved search, with Planning active', () => {
    const html = renderToStaticMarkup(<Dates sample={fixtures} locale="en" view="pick" preserveLocale />);
    for (const path of ['/planning', '/planning/dates/range', '/planning/dates/results', '/planning/dates/child']) {
      expect(html).toContain(`href="${path}?lang=en"`);
    }
    expect(html).toContain('href="/planning?lang=en" aria-current="page"');
    expect(html).not.toMatch(/SAMPLE ·|<input/);
  });

  it('renders the fixed range, service-free controls and return link', () => {
    const html = renderToStaticMarkup(<Dates sample={fixtures} locale="en" view="range" />);
    expect(html).toContain('Fri 15 Jan 2027');
    expect(html).toContain('Wed 31 Mar 2027');
    expect(html).toContain('href="/planning/dates"');
    expect(html).toContain('href="/planning/dates/results"');
    expect(html).not.toMatch(/<form|<input/);
  });

  it('renders only the eight passing rows and the approved detail copy', () => {
    const html = renderToStaticMarkup(<Dates sample={fixtures} locale="en" view="results" />);
    expect(results.flatMap(({ rows }) => rows.map(({ day }) => day))).toEqual([15, 20, 28, 11, 5, 10, 15, 24]);
    expect(html.match(/dates-day-row/g)).toHaveLength(8);
    expect(html).toContain('9:39 – 10:36 AM');
    expect(html).toContain('2:24 – 3:22 PM');
    expect(html).not.toContain('Admin only');
    expect(html).not.toMatch(/Neutral|Different rhythm/);
  });

  it('uses only the two frozen joint matches when Ravi is selected', () => {
    const html = renderToStaticMarkup(<Dates sample={fixtures} locale="en" view="results" together />);
    expect(html.match(/dates-day-row/g)).toHaveLength(2);
    expect(html).toContain('5:28 – 6:27 PM');
    expect(html).toContain('6:28 – 7:28 AM');
  });

  it('uses the three approved first-food fixtures and links to Baby names', () => {
    const html = renderToStaticMarkup(<Dates sample={fixtures} locale="en" view="child" />);
    expect(firstFood.map(({ day }) => day)).toEqual([14, 23, 25]);
    expect(profiles.kabir).toEqual({ label: 'datesKabir', ageMonths: 7, star: 'Rohini' });
    expect(html).toContain('href="/more/baby-names"');
    expect(html).toContain('Kabir · 7 months · Rohini');
    expect(html).toContain('doctor');
    expect(html.match(/dates-day-row/g)).toHaveLength(3);
  });

  it.each(['kn', 'hi'] as const)('renders %s catalogue copy', locale => {
    const c = catalogue(locale);
    expect(renderToStaticMarkup(<Dates sample={fixtures} locale={locale} view="pick" />)).toContain(c.datesQuestion);
    expect(renderToStaticMarkup(<Dates sample={fixtures} locale={locale} view="results" />)).toContain(c.datesWithRavi);
  });
});
