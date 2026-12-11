import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { liveNow } from '../app/home/now-live';
import { NowTimes } from '../app/home/now';
import { liveDayView } from '../app/home/day-live';
import type { PanchangDTO } from '../../api/src/consumer/panchang';
import type { HomeDTO } from '../../api/src/consumer/home';

const slot = (start: string, end: string) => ({ startUtc: '2026-12-07T' + start + ':00Z', endUtc: '2026-12-07T' + end + ':00Z' });
const panchang = {
  profileId: 'asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata', instantUtc: '2026-12-07T03:10:00Z',
  feed: {
    tithi: { name: 'Krishna Chaturdashi', endUtc: '2026-12-07T12:00:00Z' },
    yoga: { name: 'Siddha', endUtc: '2026-12-07T12:00:00Z' }, karana: { name: 'Vishti', endUtc: '2026-12-07T12:00:00Z' },
    nakshatra: { name: 'Vishakha', endUtc: '2026-12-07T12:00:00Z' }, sunriseUtc: '2026-12-07T00:59:00Z', sunsetUtc: '2026-12-07T12:22:00Z',
    windows: {
      hora: [{ ...slot('02:53', '03:50'), lord: 'jupiter' }, { ...slot('03:50', '04:47'), lord: 'mars' }],
      previousNight: { hora: [], choghadiya: [] },
      choghadiya: { day: [{ ...slot('02:24', '03:50'), label: 'Kaal' }], night: [] },
      rahu: slot('02:24', '03:50'),
    },
  },
} as unknown as PanchangDTO;
const home = {
  profileId: 'asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata', instantUtc: '2026-12-07T03:10:00Z',
  feed: { times: { best: slot('04:00', '05:00'), good: [slot('03:50', '04:00')] } },
} as unknown as HomeDTO;

it('maps consecutive timing slots and the earliest future window at the profile location', () => {
  expect(liveNow(home, panchang, 'en')).toEqual({
    meta: 'Mon 7 Dec · 8:40 AM · Bengaluru', hora: 'Jupiter · till 9:20 AM', choghadiya: 'Kaal · till 9:20 AM',
    star: 'Vishakha', rahu: expect.stringContaining('7:54 AM'), next: expect.stringContaining('9:20 AM'),
    rising: undefined,
  });
  const boundary = liveNow(home, panchang, 'en', '2026-12-07T03:50:00Z');
  expect(boundary.hora).toBe('Mars · till 10:17 AM');
  expect(boundary.choghadiya).toBeUndefined();
  expect(liveNow({ ...home, profileId: 'dev' }, panchang, 'en').hora).toBeUndefined();
});

it.each(['en', 'kn', 'hi'] as const)('keeps timing headings and unavailable values in %s', locale => {
  const c = catalogue(locale);
  const html = render(<NowTimes locale={locale} model={{}} back={() => {}} />).replaceAll('&#x27;', "'");
  const labels = [c.chartRightNow, c.plusHora, c.plusChoghadiya, c.homeV14PanchangStar,
    c.panRahu, c.homeFigNext, c.homeFigFullDay];
  expect(labels.map(label => html.indexOf(label))).toEqual(labels.map(label => html.indexOf(label)).sort((a, b) => a - b));
  expect(labels.every(label => html.includes(label))).toBe(true);
  expect(html).toContain(c.homeV15Unavailable);
  for (const label of [c.comingSoon, c.homeFigRising, c.homeFigPakshi, c.homeFigPanchak, c.homeFigBhuta]) {
    expect(html).not.toContain(label);
  }
});

it('uses saved panchang for the four low-data rows', () => {
  const model = liveDayView(null, panchang, 'en', undefined);
  expect(model.panchangRows?.map(row => row.value)).toEqual([
    '6:29 AM · 5:52 PM', 'Krishna Chaturdashi', 'Vishakha', expect.stringContaining('7:54 AM'),
  ]);
});
