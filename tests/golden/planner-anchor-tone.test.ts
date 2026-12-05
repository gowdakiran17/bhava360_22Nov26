import { beforeAll, expect, it } from 'vitest';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import { createVedicTodayEngine } from '../../packages/engine-vedic/src';

const timingCity = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' };
const asha = { ...timingCity, timingCity, birthInstantUtc: '1999-01-20T08:30:00Z' };

let engine: ReturnType<typeof createVedicTodayEngine>;
beforeAll(async () => {
  engine = createVedicTodayEngine(await createSwissEphemeris());
});

it.each(['known', 'approximate', 'unknown'] as const)(
  'keeps the planner anchor tone identical to the full day for %s birth time',
  (timePrecision) => {
    for (const localDate of ['2026-01-01', '2026-01-03', '2026-01-07']) {
      const input = { ...asha, timePrecision, localDate };
      const { dayTone, tithi, convention: { anchorUtc } } = engine.toneFacts(input).facts;
      expect(engine.anchorTone(input)).toEqual({ dayTone, tithi, anchorUtc });
    }
  },
);
