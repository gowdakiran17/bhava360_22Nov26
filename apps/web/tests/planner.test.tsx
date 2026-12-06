import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { SamplePlanner as Planner } from '../app/dev/gallery/planner/sample-planner';
import { samplePlanner } from '../app/planning/sample';
import { Day } from '../app/planning/day';
const c = catalogue('en');
it('renders the frozen December fixture, the purchase dates and the consumer lock', () => {
  const html = renderToStaticMarkup(<Planner locale="en" />);
  for (const s of [
    c.sampleHeroDate,
    c.sampleMonthSubtitle,
    c.plannerD14Title,
    c.plannerD23Title,
    c.plannerD25Title,
    '3:57–4:55 PM',
    '1:35–3:00 PM',
    '6:27 AM',
    '5:52 PM',
    c.plannerTech,
    'aria-disabled="true"',
  ])
    expect(html).toContain(s);
  expect(html.match(/class="plan-date"/g)).toHaveLength(31);
  expect(html.match(/data-best="true"/g)).toHaveLength(3);
  expect(html).not.toContain(c.homeToday);
  expect(html).not.toContain('kundali-grid');
});
it('keeps Ravi’s month frame and sections without Asha’s data', () => {
  const html = renderToStaticMarkup(
    <Planner locale="en" initialProfile="Ravi" />,
  );
  for (const s of [
    c.homeYourMonth,
    c.plannerPlan,
    c.plannerTimes,
    c.plannerReminders,
    c.plannerAsk,
    c.plannerTech,
    c.panNoData,
  ])
    expect(html).toContain(renderToStaticMarkup(<>{s}</>));
  for (const s of [
    c.sampleHeroDate,
    c.plannerD14Text,
    '12:14–1:11 PM',
    'plan-date"',
  ])
    expect(html).not.toContain(s.replaceAll("'", '&#x27;'));
});
it('renders the approved 14 December purchase windows and local day panchang', () => {
  const html = renderToStaticMarkup(
    <Day
      c={c}
      data={samplePlanner(c, 'en').day(14, 'plannerVehicle')!}
      purchase
      soon={() => {}}
    />,
  );
  for (const s of [
    c.plannerForYou,
    '6:33–7:30 AM',
    '3:05–4:02 PM',
    '7:58–9:24 AM',
    '10:49 AM–12:14 PM',
    '1:39–3:05 PM',
    c.plannerYogaEnds,
    c.plannerSets,
    c.plannerAskDay,
  ])
    expect(html).toContain(s);
  expect(html).not.toContain(c.plannerHealth);
});

it('labels calendar tones through the date controls and the visible legend', () => {
  const html = renderToStaticMarkup(<Planner locale="en" />);
  const legend = html.split('class="plan-legend"')[1].split('class="plan-key"')[0];
  for (const key of ['supportive', 'steady', 'takeCare'] as const) {
    expect(legend).toContain(`data-mark="${key}" aria-hidden="true"></i>${c[key]}`);
    expect(html).toMatch(new RegExp('aria-label="[^"]+,' + ' ' + c[key]));
  }
});
