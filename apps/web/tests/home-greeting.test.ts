import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { homeGreeting } from '../app/home/greeting';

it.each([
  ['23:29', 'homeV15GreetingHello'],    // 04:59, previous UTC day
  ['23:30', 'homeV15Greeting'],         // 05:00, previous UTC day
  ['06:29', 'homeV15Greeting'],         // 11:59
  ['06:30', 'homeV15GreetingAfternoon'], // 12:00
  ['11:29', 'homeV15GreetingAfternoon'], // 16:59
  ['11:30', 'homeV15GreetingEvening'],  // 17:00
  ['15:29', 'homeV15GreetingEvening'],  // 20:59
  ['15:30', 'homeV15GreetingHello'],    // 21:00
  ['18:30', 'homeV15GreetingHello'],    // 00:00
] as const)('selects the greeting for %s UTC in Bengaluru', (utc, key) => {
  for (const locale of ['en', 'kn', 'hi'] as const) {
    expect(homeGreeting(locale, '2026-12-07T' + utc + ':00Z', 'Asia/Kolkata')).toBe(catalogue(locale)[key]);
  }
});
