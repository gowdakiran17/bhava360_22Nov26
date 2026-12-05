import { expect, it } from 'vitest';
import { birthEpoch, resolveBirth, utcNanoseconds } from '@bhava360/core';
import { createSwissEphemeris } from './index';

it('finds the published solar and lunar eclipses that follow the Asha fixture instant', async () => {
  const zone = 'Asia/Kolkata';
  const utc = resolveBirth('1999-01-20', '14:00', zone);
  const { jdUt } = birthEpoch(utc, zone, 'known');
  const result = (await createSwissEphemeris()).nextEclipses!(jdUt, 12.9716, 77.5946);
  // NASA/GSFC solar and lunar eclipse catalogs, 1901–2000.
  expect(result.events.map(event => [event.kind, event.maximumUtc.slice(0, 10), event.visible])).toEqual([
    ['lunar', '1999-01-31', true],
    ['solar', '1999-02-16', false],
    ['lunar', '1999-07-28', true],
    ['solar', '1999-08-11', true],
  ]);
  for (const event of result.events) {
    expect(utcNanoseconds(event.firstContactUtc)).toBeLessThan(utcNanoseconds(event.maximumUtc));
    expect(utcNanoseconds(event.maximumUtc)).toBeLessThan(utcNanoseconds(event.lastContactUtc));
  }
  expect(result.nextVisible).toEqual(result.events[0]);
});
