import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { TodaySections } from '../app/home/today';
import { sampleToday } from '../app/home/sample';

const order = ['week', 'period', 'times', 'sky', 'life', 'shifts', 'ahead', 'ask'];
const c = catalogue('en');

it('keeps every section in order with a plain fallback and a retry', () => {
  const html = render(<TodaySections locale="en" model={{}} retry={() => {}} />);
  expect([...html.matchAll(/<section id="home-([^"]+)"/g)].map(match => match[1])).toEqual(order);
  for (const id of order) {
    const section = html.split('id="home-' + id + '"')[1].split('</section>')[0];
    expect(section).not.toContain(c.comingSoon);
    expect(section).toContain(id === 'ask' ? '<form action="/ask"' : c.homeV15Unavailable);
    expect(section).toContain(c.homeLiveRetry);
  }
  expect(html).not.toContain('Asha');
});

it('shows the unknown-time design and uses only one AI marker', () => {
  const html = render(<TodaySections locale="en" model={sampleToday('en', true)} />);
  expect(html).toContain(c.homeV13NeedsTime);
  expect(html).toContain(c.homeV13PeriodNeedsTime);
  expect(html).toContain('Widely good day for new starts');
  expect(html.match(/✦/g)).toHaveLength(1);
  expect(html).not.toMatch(/role="tab"|#home-panchang/);
});
