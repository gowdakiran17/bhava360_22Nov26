import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { SampleChart } from '../app/chart/sample-chart';
import { CareerHouse, Venus } from '../app/chart/detail';
import { catalogue } from '@bhava360/i18n';
const c = catalogue('en');
describe('local Chart tab', () => {
  it('renders Asha’s frozen chart, five sections and the consumer lock', () => {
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
      c.chartAdmin,
      'aria-disabled="true"',
    ])
      expect(html).toContain(value);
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
      c.comingSoon,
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
      c.chartVenusTech,
    ])
      expect(venus).toContain(s);
    for (const s of [
      c.chartHouseIntro,
      c.chartReading,
      c.chartT6,
      c.chartHelp3,
      c.chartHouseTech,
    ])
      expect(house).toContain(s);
  });
});
