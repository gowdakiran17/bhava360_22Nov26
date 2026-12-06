import { birthEpoch, resolveBirth } from '@bhava360/core';
import { createSwissEphemeris } from '@bhava360/ephemeris-swiss';
import { catalogue } from '@bhava360/i18n';
import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('@bhava360/ephemeris-swiss', async (importOriginal) => {
  const swiss =
    await importOriginal<typeof import('@bhava360/ephemeris-swiss')>();
  return {
    ...swiss,
    createSwissEphemeris: vi.fn(swiss.createSwissEphemeris),
  };
});

const timeZone = 'Asia/Kolkata';
const asha = {
  id: 'asha',
  name: 'Asha',
  city: 'Bengaluru',
  latitude: 12.9716,
  longitude: 77.5946,
  timeZone,
  birthInstantUtc: resolveBirth('1999-01-20', '14:00', timeZone),
  timePrecision: 'known' as const,
};

beforeEach(() => {
  vi.resetModules();
  vi.mocked(createSwissEphemeris).mockClear();
});

it('loads Swiss once for concurrent builds across the consumer', async () => {
  const [
    { buildHome },
    { buildPlanner },
    { buildAsk },
    { buildReportsHub },
    { buildTransits },
    { buildDasha },
    { buildChart },
    { buildPanchang },
  ] = await Promise.all([
    import('./home'),
    import('./planner'),
    import('./ask'),
    import('./reports'),
    import('./transits'),
    import('./dasha'),
    import('./chart'),
    import('./panchang'),
  ]);
  expect(createSwissEphemeris).not.toHaveBeenCalled();

  const locale = 'en';
  const approvedRules = new Set<string>();
  const enabled = true;
  const environment = 'test';
  const pin = '2026-12-03';
  const args = [locale, approvedRules, enabled, environment, pin] as const;
  const [chart, ...feeds] = await Promise.all([
    buildChart(asha, ...args),
    buildHome(asha, 'today', ...args),
    buildPlanner(asha, ...args),
    buildAsk(asha, catalogue(locale).askCar, ...args),
    buildReportsHub(asha, { locale, approvedRules, enabled, environment, pin }),
    buildTransits(asha, 'sky', ...args),
    buildDasha(asha, ...args),
    buildPanchang(asha, ...args),
  ]);

  expect(chart).toMatchObject({
    profileId: asha.id,
    chart: expect.any(Object),
  });
  for (const build of feeds)
    expect(build).toMatchObject({
      profileId: asha.id,
      feed: expect.any(Object),
    });
  expect(createSwissEphemeris).toHaveBeenCalledTimes(1);
}, 30_000);

it('restores Lahiri after a Krishnamurti call on the shared port', async () => {
  const { getSwissEphemeris } = await import('./runtime');
  const port = await getSwissEphemeris();
  const { jdUt } = birthEpoch(
    asha.birthInstantUtc,
    timeZone,
    asha.timePrecision,
  );
  const before = port.longitude(jdUt, 'moon', 'lahiri');
  const kp = port.longitude(jdUt, 'moon', 'krishnamurti');
  expect(kp.longitude).not.toBeCloseTo(before.longitude, 3);

  const shared = await getSwissEphemeris();
  expect(shared).toBe(port);
  expect(shared.longitude(jdUt, 'moon', 'lahiri')).toEqual(before);
});

it('retries the shared port and engine after a failed initialization', async () => {
  const { getSwissEphemeris, getVedicEngine } = await import('./runtime');
  const error = new Error('Ephemeris initialization failed');
  vi.mocked(createSwissEphemeris).mockRejectedValueOnce(error);

  const port = getSwissEphemeris();
  const engine = getVedicEngine();
  expect(getSwissEphemeris()).toBe(port);
  expect(getVedicEngine()).toBe(engine);
  await Promise.all([
    expect(port).rejects.toBe(error),
    expect(engine).rejects.toBe(error),
  ]);
  expect(createSwissEphemeris).toHaveBeenCalledTimes(1);

  const recovered = await getVedicEngine();
  expect(await getVedicEngine()).toBe(recovered);
  expect(createSwissEphemeris).toHaveBeenCalledTimes(2);
});

it('shares horizon calculations for the same day, place and convention', async () => {
  const { reuseHorizonEvents } = await import('./runtime');
  const ephemeris = await createSwissEphemeris();
  const riseSet = vi.spyOn(ephemeris, 'riseSet');
  const port = reuseHorizonEvents(ephemeris);
  const { jdUt } = birthEpoch('2026-12-05T18:30:00Z', timeZone, 'known');
  const args = [jdUt, 'sun', 'rise', asha.latitude, asha.longitude] as const;
  expect(port.riseSet(...args)).toBe(port.riseSet(...args));
  expect(riseSet).toHaveBeenCalledTimes(1);
  port.riseSet(...args, 0, 'traditional-disc-centre');
  port.riseSet(jdUt + 1, 'sun', 'rise', asha.latitude, asha.longitude);
  expect(riseSet).toHaveBeenCalledTimes(3);
});
