import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { SampleNewClothes } from './sample-view';
import { clothesDay, sample } from './sample';

const c = catalogue('en');

function assertCommon(html: string, navHref: string, city: string) {
  expect(html).toMatch(new RegExp('href="' + navHref + '" aria-current="page"'));
  expect(html).toContain(c.footer);
  expect(html).toContain(city);
  expect(html).not.toMatch(/\bSAMPLE\b|Sample for a made-up person|<input|Admin only/);
}

it('renders the frozen plan, its windows, and the three approved upcoming days', () => {
  const html = renderToStaticMarkup(<SampleNewClothes locale="en" view="plan" />);
  for (const text of [
    'New clothes', 'TODAY · THU 3 DEC', 'A good day to wear something new', 'Good day',
    'Uttara Phalguni', '6:28–9:24 AM', c.clothesHealth, 'Hasta', 'From 9:24 AM', c.clothesSuccess,
    'Why this reading.', 'Next good days', 'Hasta till 10:25 AM, then Chitra',
    'Chitra till 11:49 AM, then Swati', 'Swati till 1:40 PM, then Vishakha',
    'Add to calendar', 'Remind me', 'Ask about a day', '✦ AI', '“When may I wear something new?”',
  ]) expect(html).toContain(text);
  assertCommon(html, '/planning', 'Times are for Bengaluru.');
});

it.each([
  {
    view: 'good',
    day: 'Thursday, 3 Dec',
    month: 'Kartika',
    headline: 'Good day to wear something new',
    summary: c.clothesGoodSummary,
    parts: [
      'Krishna Dashami', 'till 11:04 PM',
      'Uttara Phalguni', 'till 9:24 AM, then Hasta',
      'Priti', 'till 9:16 AM, then Ayushman',
      'Vanija', 'till 10:54 AM, then Vishti',
    ],
    times: [
      '6:28 AM', '5:50 PM', '1:32 AM', '1:43 PM',
      '11:47 AM–12:32 PM', '1:35 PM–3:00 PM', '6:28 AM–7:54 AM', '9:19 AM–10:44 AM',
    ],
  },
  {
    view: 'maybe',
    day: 'Wednesday, 9 Dec',
    month: 'Margashirsha',
    headline: 'Maybe wear new clothes another day',
    summary: c.clothesMaybeSummary,
    parts: [
      'Shukla Pratipada', 'till 8:47 AM',
      'Jyeshtha', 'till 9:01 PM, then Mula',
      'Dhriti', 'till 8:40 AM, then Shula',
      'Kimstughna', 'till 7:33 PM, then Bava',
    ],
    times: [
      '6:32 AM', '5:52 PM', '6:39 AM', '6:05 PM',
      '11:49 AM–12:35 PM', '12:12 PM–1:37 PM', '7:57 AM–9:22 AM', '10:47 AM–12:12 PM',
    ],
  },
] as const)('renders the $view compact Panchang and its v1 clock set', ({ view, day, month, headline, summary, parts, times }) => {
  const html = renderToStaticMarkup(<SampleNewClothes locale="en" view={view} />);
  for (const text of ['Panchang', day, month, headline, summary, ...parts, ...times, 'Day times', 'Good · Abhijit']) {
    expect(html).toContain(text);
  }
  expect(html).toContain('href="/planning/new-clothes"');
  assertCommon(html, '/more', 'Panchang and times are for Bengaluru.');
});

it('only recognizes the two frozen dates and uses the approved synthetic profile', () => {
  expect(sample.profile).toEqual({
    name: 'Asha', birthDate: '1999-01-20', birthTime: '14:00', birthplace: 'Bengaluru',
  });
  expect(sample.good.asOf).toBe('09:40');
  expect(clothesDay(undefined)).toBe('good');
  expect(clothesDay('2026-12-03')).toBe('good');
  expect(clothesDay('2026-12-09')).toBe('maybe');
  expect(clothesDay('2026-12-04')).toBeUndefined();
  expect(clothesDay(['2026-12-03', '2026-12-09'])).toBeUndefined();
});
