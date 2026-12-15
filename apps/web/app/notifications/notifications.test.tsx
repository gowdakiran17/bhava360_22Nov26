import { describe, expect, it } from 'vitest';
import { catalogue, notificationsCatalogue } from '@bhava360/i18n';
import { historyKey, noticeItems, readHistory, recordNotices, type NoticeFeeds } from './items';

const zone = 'Asia/Kolkata';
const today = '2027-01-31';
const now = new Date('2027-01-31T03:30:00Z');
const meta = { profileId: 'asha', timeZone: zone, localDate: today };
const start = '2027-01-31T06:30:00Z';
const end = '2027-01-31T07:00:00Z';
const feeds: NoticeFeeds = {
  home: { ...meta, feed: { times: { best: { startUtc: start, endUtc: end, kind: 'abhijit', text: undefined } } } },
  dasha: { ...meta, feed: { nextSub: { lord: 'Moon', startUtc: '2027-02-27T00:00:00Z', endUtc: '2027-08-10T00:00:00Z' } } },
  festivals: [
    { ...meta, city: 'Bengaluru', name: 'Asha', month: '2027-01', feed: { festivals: [] } },
    {
      ...meta, city: 'Bengaluru', name: 'Asha', month: '2027-02', feed: { festivals: [
        { id: 'ekadashi', date: '2027-02-01', startUtc: '2027-01-31T23:00:00Z', endUtc: undefined, parana: undefined },
        { id: 'pradosh', date: '2027-02-03', startUtc: '2027-02-03T00:30:00Z', endUtc: undefined, parana: undefined },
      ] },
    },
  ],
};
const off = { me: [], dasha: false, planning: () => '' };

describe('in-app notices', () => {
  it.each(['en', 'kn', 'hi'] as const)('uses the profile feeds and localizes all three dated notices in %s', locale => {
    const c = catalogue(locale);
    const copy = notificationsCatalogue(locale);
    const items = noticeItems('asha', locale, feeds, off, now);
    expect(items.map(item => item.title)).toEqual([copy.best, c.festivalsEkadashi, copy.dasha]);
    expect(items.map(item => item.href)).toEqual([
      '/?lang=' + locale + '#home-times',
      '/planning/festivals?lang=' + locale + '&month=2027-02#festival-ekadashi-2027-02-01',
      '/chart/dasha?lang=' + locale,
    ]);
    expect(noticeItems('ravi', locale, feeds, off, now)).toEqual([]);
  });

  it('uses saved reminder preferences without duplicating dates', () => {
    const stored: Record<string, string> = {
      'reminder:planner-evening': 'on', 'reminder:planner:2027-02-01': 'on',
      'reminder:planner:2027-01-31': 'on', 'reminder:planner-digest': 'on',
      'reminder:tithi:2027-01-31': 'on', 'reminder:Ekadashi': 'on', 'reminder-timing': 'DayBefore',
    };
    const preferences = { me: [true, true, true, true], dasha: true, planning: (key: string) => stored[key] ?? '' };
    const items = noticeItems('asha', 'en', feeds, preferences, now);
    expect(items.map(({ id }) => id)).toEqual([
      'best:2027-01-31', 'today:2027-01-31', 'weekly:2027-01-25',
      'festival:ekadashi:2027-02-01', 'dasha:2027-02-27T00:00:00Z',
      'plan:2027-01-31', 'plan-eve:2027-02-01', 'plan-digest:2027-01-31', 'tithi:2027-01-31',
    ]);
    expect(items.every(item => item.reminder)).toBe(true);
    const festival = items.find(item => item.id.startsWith('festival:'));
    expect(noticeItems('asha', 'en', feeds, off, now).find(item => item.id === festival?.id)?.reminder).toBe(false);
  });

  it('excludes a stale Home response and sub-period changes beyond the next 30 days', () => {
    const data: NoticeFeeds = {
      ...feeds,
      home: { ...feeds.home!, localDate: '2027-01-30' },
      dasha: { ...meta, feed: { nextSub: { lord: null, startUtc: '2027-03-03T00:00:00Z', endUtc: end } } },
    };
    expect(noticeItems('asha', 'en', data, off, now).map(item => item.id)).toEqual(['festival:ekadashi:2027-02-01']);
  });

  it('keeps seen and cleared state by profile and reuses IDs across languages', () => {
    const items = noticeItems('asha', 'en', feeds, off, now);
    const seen = recordNotices({}, items, +now);
    const cleared = recordNotices(seen, items, +now, true);
    const stored = new Map([[historyKey('asha'), JSON.stringify(cleared)]]);
    const storage = { getItem: (key: string) => stored.get(key) ?? null };
    expect(readHistory(storage, 'ravi')).toEqual({});
    expect(Object.values(seen)).toEqual(items.map(() => ({ seenAt: +now })));
    expect(noticeItems('asha', 'kn', feeds, off, now).every(item => readHistory(storage, 'asha')[item.id].cleared)).toBe(true);
    expect(recordNotices(cleared, items, +now)).toEqual(cleared);
    expect(recordNotices(cleared, [], +now + 63 * 86_400_000)).toEqual({});
  });
});

it('shows a single notice per observance for Asha on December 16 and 20', () => {
  const festivals: NoticeFeeds['festivals'] = [{
    ...meta, city: 'Bengaluru', name: 'Asha', month: '2026-12',
    feed: { festivals: [
      { id: 'dhanu', date: '2026-12-16', startUtc: '2026-12-16T05:00:00Z', endUtc: undefined, parana: undefined },
      { id: 'sankranti', date: '2026-12-16', startUtc: '2026-12-16T05:00:00Z', endUtc: undefined, parana: undefined },
      { id: 'ekadashi', date: '2026-12-20', startUtc: '2026-12-19T16:39:00Z', endUtc: undefined, parana: undefined },
      { id: 'mokshada', date: '2026-12-20', startUtc: '2026-12-19T16:39:00Z', endUtc: undefined, parana: undefined },
    ] },
  }];
  const items = noticeItems('asha', 'en', { festivals }, off, new Date('2026-12-09T13:20:00Z'), true);
  expect(items.map(({ date, title }) => [date, title])).toEqual([
    ['2026-12-16', 'Dhanu Sankranti · Dhanurmasa begins'],
    ['2026-12-20', 'Mokshada Ekadashi · Gita Jayanti'],
  ]);
});
