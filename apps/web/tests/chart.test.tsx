import { renderToStaticMarkup } from 'react-dom/server';
import * as React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { SampleChart } from '../app/chart/sample-chart';
import { houseLabel } from '../app/chart/model';
import { Kundali } from '../app/chart/kundali';
import { Chart } from '../app/chart/chart';
import { presentChart } from '../app/chart/presentation';
import { buildChart } from '../../api/src/consumer/chart';
import { resolveBirth } from '../../../packages/core/src';
import { CareerHouse, Venus } from '../app/chart/detail';
import { catalogue, chartDivisionCatalogue } from '@bhava360/i18n';
vi.mock('react', { spy: true });

const c = catalogue('en');
describe('local Chart tab', () => {
  it('renders Asha’s frozen chart, five sections without technical rows', () => {
    const html = renderToStaticMarkup(<SampleChart locale="en" />);
    for (const section of [
      c.chartWho,
      c.chartBirth,
      c.chartStrengths,
      c.chartPlanets,
      c.chartPeriods,
    ])
      expect(html).toContain('<h2>' + section + '</h2>');
    for (const value of [
      c.chartBorn,
      c.chartMoonValue,
      c.chartPeriodCurrent,
    ])
      expect(html).toContain(value);
    expect(html).not.toContain(c.chartTech);
    expect(html).not.toContain(c.homeToday);
    expect(html.match(/class="kundali-cell"/g)).toHaveLength(12);
    expect(html.match(/data-testid="AIBadge"/g)).toHaveLength(1);
  });
  it('preserves the chart frame and headings for Ravi without borrowing placements', () => {
    const html = renderToStaticMarkup(
      <SampleChart locale="en" initialProfile="Ravi" />,
    );
    for (const s of [
      c.chartWho,
      c.chartBirth,
      c.chartPeriods,
      c.chartSouth,
      c.chartD9,
      c.chartReadingDisabled,
    ])
      expect(html).toContain(s);
    for (const s of [
      c.chartBorn,
      c.chartMoonValue,
      c.chartTaurus,
      c.chartPeriodCurrent,
    ])
      expect(html).not.toContain(s);
  });
  it('has both complete chart details, including the later timeline', () => {
    const venus = renderToStaticMarkup(<Venus c={c} />),
      house = renderToStaticMarkup(<CareerHouse c={c} ask={() => {}} />);
    for (const s of [
      c.chartMeaning,
      c.chartActiveText,
      c.chartBring3,
    ])
      expect(venus).toContain(s);
    for (const s of [
      c.chartHouseIntro,
      c.chartReading,
      c.chartT6,
      c.chartHelp3,
    ])
      expect(house).toContain(s);
  });
});

it.each(['en', 'kn', 'hi'] as const)('renders deterministic live identity and periods in %s', async locale => {
  const timeZone = 'Asia/Kolkata';
  const profile = {
    id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
  };
  const dto = await buildChart(profile, locale, new Set(), true, 'test', '2026-12-03');
  const data = presentChart(locale, dto)!;
  expect(data.navamsa?.planets).toHaveLength(9);
  expect(Object.values(data.navamsa!.houses).every(h => h.n === null)).toBe(true);
  const copy = catalogue(locale);
  expect(data.navamsa?.gridHelp).toBe(copy.chartNavamsaNearBoundary);
  expect(data.navamsa?.text).toBeTruthy();
  const details = data.details;
  if (!details || details === 'sample') throw new Error('Missing live fixture');
  for (const house of Object.values(details.houses ?? {}))
    expect(house?.text).not.toBe(copy.chartReadingUnavailable);
  for (const planet of Object.values(details.planets ?? {}))
    expect(planet.active).not.toBe(copy.chartAddBirthTime);
  expect(details.planets?.Jupiter?.active).toContain(copy.chartActiveMain);
  const cached = JSON.parse(JSON.stringify(dto, (key, value) =>
    key === 'birthDate' || key === 'birthTime' ? undefined : value));
  const restored = presentChart(locale, cached)!;
  const restoredDetails = restored.details;
  if (!restoredDetails || restoredDetails === 'sample') throw new Error('Missing cached fixture');
  expect(restoredDetails.planets?.Jupiter?.active).toContain(copy.chartActiveMain);
  expect(restored.navamsa?.gridHelp).toBe(copy.chartNavamsaNearBoundary);
  const html = renderToStaticMarkup(<Chart locale={locale} data={data} select={() => {}}
    view={{ state: 'ready', active: profile.id, profiles: [profile] }} />);
  expect(html).toContain(data.identityNote);
  expect(html).toContain(catalogue(locale).chartTimeline);
  expect(html).not.toContain('data-testid="AIBadge"');
  expect(html).not.toMatch(/\bsoon\b|ಶೀಘ್ರದಲ್ಲೇ|जल्द आ रहा है/iu);
});


describe('Navamsa chart', () => {
  const timeZone = 'Asia/Kolkata';
  const asha = {
    id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone, latitude: 12.9716, longitude: 77.5946,
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone), timePrecision: 'known' as const,
  };

  function renderD9(data: React.ComponentProps<typeof Kundali>['data'], layout: 'South' | 'North') {
    const state = vi.mocked(React.useState)
      .mockReturnValueOnce([layout, vi.fn()]).mockReturnValueOnce(['D9', vi.fn()]);
    try {
      return renderToStaticMarkup(<Kundali c={c} locale="en" data={data} open={() => {}} selected="" />);
    } finally {
      state.mockReset();
    }
  }

  it.each(['South', 'North'] as const)('draws all D9 signs and planets with %s selected', async layout => {
    const dto = await buildChart(asha, 'en', new Set(), true, 'test', '2026-12-03');
    const data = presentChart('en', dto)!;
    const html = renderD9(data, layout);
    expect(html.match(/class="kundali-cell"/g)).toHaveLength(12);
    const planetLabels = [...html.matchAll(/<b data-active="false">([^<]+)/g)].map(match => match[1]);
    expect(planetLabels.sort()).toEqual(data.navamsa!.planets.map(p => c[`chartAbbr${p.key}`]).sort());
    expect(html).not.toContain('kundali-north');
    expect(html.includes(chartDivisionCatalogue('en').chartChooseSouth)).toBe(layout === 'North');
  });

  it('shows the unavailable reading when a chart has no D9', async () => {
    const dto = await buildChart(asha, 'en', new Set(), true, 'test', '2026-12-03');
    const html = renderD9(presentChart('en', { ...dto, chart: { ...dto.chart!, navamsa: null } }), 'North');
    expect(html).toContain(c.chartReadingUnavailable);
    expect(html).not.toContain('You can select D1 to see your birth chart.');
    expect(html).not.toContain('kundali-grid');
  });
});

it('uses Hindi ordinal words and a matching tenth-house title', () => {
  const hi = catalogue('hi');
  expect([1, 2, 3, 10, 12].map(n => houseLabel(hi, n)))
    .toEqual(['पहला भाव', 'दूसरा भाव', 'तीसरा भाव', 'दसवाँ भाव', 'बारहवाँ भाव']);
  expect(hi.chartHouseTitle.startsWith(houseLabel(hi, 10))).toBe(true);
});
