import { catalogue } from '@bhava360/i18n';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { offsetDay, yearBound } from '../pick-date';
import { HoraExplorer, horaRows } from './explorer';

const first = { startUtc: '2026-12-07T01:00:00Z', endUtc: '2026-12-07T02:00:00Z' };
const second = { startUtc: first.endUtc, endUtc: '2026-12-07T03:00:00Z' };
const day = {
  localDate: '2026-12-07', timeZone: 'Asia/Kolkata', city: 'Bengaluru',
  feed: { windows: {
    hora: [{ ...first, lord: 'moon' }, { ...second, lord: 'saturn' }],
    choghadiya: { day: [{ ...first, label: 'amrit' }, { ...second, label: 'kaal' }], night: [] },
  } },
};

it('filters Hora by planet and joins Choghadiya at the slot start', () => {
  expect(horaRows(day, 'Saturn')).toEqual([{ ...second, lord: 'Saturn', rhythm: 'kaal' }]);
  expect(horaRows(day, 'Sun')).toEqual([]);
  expect(horaRows({ ...day, feed: null })).toEqual([]);
});

it('renders Hora Explorer copy in each locale', () => {
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const c = catalogue(locale);
    const html = renderToStaticMarkup(<HoraExplorer locale={locale} days={[day]} />);
    expect(html).toContain(c.figHoraTime);
    expect(html).not.toContain(c.figHoraMoreSystems);
    expect(html).toContain(c.plusKaal);
  }
});

it('moves across civil dates and clamps leap days at the five-year bounds', () => {
  expect(offsetDay('2026-12-31', 1)).toBe('2027-01-01');
  expect(yearBound('2024-02-29', -5)).toBe('2019-02-28');
  expect(yearBound('2024-02-29', 5)).toBe('2029-02-28');
});
