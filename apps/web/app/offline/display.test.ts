import { describe, expect, it } from 'vitest';
import type { PanchangDTO } from '../../../api/src/consumer/panchang';
import { offlinePanchang } from './display';

function panchang(city: string, timeZone: string, localDate = '2026-12-07') {
  return {
    city, timeZone, localDate,
    feed: {
      sunriseUtc: '2026-12-07T00:59:00Z',
      sunsetUtc: '2026-12-07T12:22:00Z',
      tithi: { name: 'Krishna Chaturdashi' },
      windows: { rahu: { startUtc: '2026-12-07T02:24:00Z', endUtc: '2026-12-07T03:50:00Z' } },
    },
  } as PanchangDTO;
}

describe('saved Panchang display', () => {
  it('renders no saved values without a feed', () => {
    expect(offlinePanchang(undefined, 'en')).toBeUndefined();
    expect(offlinePanchang({ ...panchang('Bengaluru', 'Asia/Kolkata'), feed: null }, 'en')).toBeUndefined();
  });

  it('formats the active profile’s city and local clock', () => {
    const asha = offlinePanchang(panchang('Bengaluru', 'Asia/Kolkata'), 'en');
    const dev = offlinePanchang(panchang('Chennai', 'Asia/Kolkata', '2026-12-08'), 'en');
    expect(asha).toMatchObject({ city: 'Bengaluru', tithi: 'Krishna Chaturdashi' });
    expect(asha?.sun).toMatch(/6:29.*5:52/);
    expect(asha?.rahu).toMatch(/7:54.*9:20/);
    expect(dev?.city).toBe('Chennai');
    expect(dev?.date).not.toBe(asha?.date);
  });

  it('localizes the saved day and omits an incomplete sunrise or sunset', () => {
    const data = panchang('Bengaluru', 'Asia/Kolkata');
    expect(offlinePanchang(data, 'kn')?.date).toMatch(/[\u0c80-\u0cff]/);
    expect(offlinePanchang(data, 'hi')?.date).toMatch(/[\u0900-\u097f]/);
    if (data.feed) data.feed.sunsetUtc = null;
    expect(offlinePanchang(data, 'en')?.sun).toBeUndefined();
  });
});
