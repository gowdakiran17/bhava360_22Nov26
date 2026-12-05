import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import {
  createVedicDashaWindowEngine,
  createVedicEngine,
  createVedicMonthEngine,
  createVedicNatalReadingEngine,
  createVedicTodayEngine,
  createVedicTransitAreaEngine,
  createVedicWeekEngine,
  type VedicTodayInput,
} from '@bhava360/engine-vedic';
import { factsCache } from './facts-cache';

function memoize<T>(create: () => T | Promise<T>): () => Promise<T> {
  let promise: Promise<T> | undefined;
  return () =>
    (promise ??= Promise.resolve()
      .then(create)
      .catch((error) => {
        promise = undefined;
        throw error;
      }));
}

export const getSwissEphemeris = memoize(createSwissEphemeris);

export const getVedicEngine = memoize(async () =>
  createVedicEngine(await getSwissEphemeris()),
);

export const getVedicDashaWindowEngine = memoize(async () =>
  createVedicDashaWindowEngine(await getSwissEphemeris()),
);

export const getVedicNatalReadingEngine = memoize(async () =>
  createVedicNatalReadingEngine(await getSwissEphemeris()),
);

export const getVedicTodayEngine = memoize(async () =>
  createVedicTodayEngine(
    await getSwissEphemeris(),
    await getVedicDashaWindowEngine(),
  ),
);

const todayFacts = factsCache<{
  today: ReturnType<Awaited<ReturnType<typeof getVedicTodayEngine>>['computeFacts']>;
  bestKind: string;
}>(128);

export function getConsumerTodayFacts(profileId: string, input: VedicTodayInput) {
  const key = [
    profileId, input.birthInstantUtc, input.timePrecision, input.timeZone,
    input.latitude, input.longitude, input.nodeType, input.localDate,
    input.timingCity.timeZone, input.timingCity.latitude, input.timingCity.longitude,
  ];
  return todayFacts(key, async () => {
    const engine = await getVedicTodayEngine();
    let bestKind = 'best';
    const today = engine.computeFacts(input, kind => { bestKind = kind; });
    return { today, bestKind };
  });
}

export const getVedicWeekEngine = memoize(async () =>
  createVedicWeekEngine(
    await getSwissEphemeris(),
    await getVedicTodayEngine(),
    await getVedicDashaWindowEngine(),
  ),
);

export const getVedicMonthEngine = memoize(async () =>
  createVedicMonthEngine(
    await getSwissEphemeris(),
    await getVedicDashaWindowEngine(),
  ),
);

export const getVedicTransitAreaEngine = memoize(async () =>
  createVedicTransitAreaEngine(
    await getSwissEphemeris(),
    await getVedicDashaWindowEngine(),
  ),
);
