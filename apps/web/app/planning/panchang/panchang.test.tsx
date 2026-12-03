import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import PlanningPage from '../page';
import HomePage from '../../page';
import { Panchang } from './panchang';
import { TithiDetails } from './tithi-sheet';
import { sampleDisplay } from './sample';

const c = catalogue('en');

it('renders the complete frozen Panchang and Planning chrome without requesting data', () => {
  const fetch = vi.spyOn(globalThis, 'fetch');
  try {
    const html = renderToStaticMarkup(<Panchang locale="en" />);
    expect(html).toContain('Today&#x27;s <em>Panchang</em>');
    expect(html).toContain(c.panHeroDetail);
    expect(html).toMatch(/href="\/planning" role="tab" aria-selected="false"/);
    expect(html).toMatch(
      /href="\/planning\/panchang" role="tab" aria-selected="true"/,
    );
    expect(html).toContain(
      'aria-current="date" aria-description="Thu 3 Dec, Take care"',
    );
    expect(html).toContain('href="/planning" aria-current="page"');
    for (const entry of [
      '6:27 AM',
      '5:52 PM',
      '1:44 PM',
      '2:20 AM',
      c.panTithiText,
      c.panNakshatraText,
      c.panYogaText,
      c.panKaranaText,
      '6:28 AM',
      '9:40 AM',
      '4:46–5:37 AM',
      '11:46 AM–12:32 PM',
      '4:08–5:48 AM',
      '1:35–3:00 PM',
      '6:27–7:53 AM',
      '9:18–10:44 AM',
      '10:15–11:01 AM',
      '2:49–3:35 PM',
      c.panMoonDates,
      c.panEkadashi,
      c.panAmavasya,
      c.panVivah,
      c.panAsk,
      c.panTechnical,
      c.chartAdmin,
    ])
      expect(html).toContain(entry);
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/SAMPLE ·|>SAMPLE</);
    const plusBlock = html.indexOf('id="plus-today-title"');
    expect(plusBlock).toBeGreaterThan(html.indexOf(c.panFestivals));
    expect(plusBlock).toBeLessThan(html.indexOf(c.panTechnical));
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

it('keeps the same section headings for a profile without fixture data', () => {
  const html = renderToStaticMarkup(
    <Panchang locale="en" initialProfile="Ravi" />,
  );
  for (const heading of [
    c.panDay,
    c.panSuits,
    c.panParts,
    c.panGlance,
    c.panGoodTimes,
    c.panAvoidTimes,
    c.panMoonNote,
    c.panFestivals,
    c.panAsk,
    c.panTechnical,
  ]) {
    expect(html).toContain(heading.replace("'", '&#x27;'));
  }
  expect(html).toContain(c.comingSoon);
  for (const value of [
    c.panHeroDetail,
    c.panTithiTitle,
    c.panMoonTitle,
    '6:27 AM',
  ]) {
    expect(html).not.toContain(value);
  }
});

it('renders the approved Tithi details and keeps technical content locked', () => {
  const html = renderToStaticMarkup(<TithiDetails c={c} open={vi.fn()} display={sampleDisplay(c)} />);
  for (const value of [
    c.panBegan,
    '10:53 PM',
    c.panEnds,
    '11:04 PM',
    c.panDuration,
    c.panMeaning,
    c.panTraditionally,
    c.panKeep,
    c.panInside,
    c.panForAsha,
    c.panRemind,
    c.panAskTithi,
    c.chartAdmin,
  ])
    expect(html).toContain(value);
  expect(html).toContain('aria-disabled="true"');
});

it('hands the Planning tab to Planner and leaves Panchang on its own route', () => {
  expect(PlanningPage).not.toBe(HomePage);
  expect(PlanningPage.name).toBe('PlannerPage');
});
