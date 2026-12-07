import { catalogue } from '@bhava360/i18n';
import { expect, it } from 'vitest';
import type { DatesDTO } from '../../../../../api/src/consumer/dates';
import { deliveryRows } from './delivery';

it.each(['en', 'kn', 'hi'] as const)('shows delivery windows with localized dates and tones in %s', locale => {
  const c = catalogue(locale);
  const windows = [c.steady, c.takeCare, c.supportive].map((tone, index) => ({
    startLocal: `2026-12-1${index}T10:00:00+05:30`,
    endLocal: `2026-12-1${index}T11:00:00+05:30`,
    localized_tone: tone, user_text: '',
    why: null, keepFree: null,
  }));
  const feed: DatesDTO = {
    profileId: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata', localDate: '2026-12-07',
    activity: 'vehicle-purchase', from: '2026-12-07', to: '2027-01-05', partnerId: null,
    feed: { windows, aiLine: null, dayTones: {} },
  };
  const rows = deliveryRows(feed, locale);
  expect(rows.map(({ date, tone }) => ({ date, tone }))).toEqual([
    { date: '2026-12-10', tone: c.steady },
    { date: '2026-12-12', tone: c.supportive },
  ]);
  expect(rows[0].time).toBe(new Intl.DateTimeFormat(locale, {
    timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit',
  }).formatRange(new Date(windows[0].startLocal), new Date(windows[0].endLocal)));
});
