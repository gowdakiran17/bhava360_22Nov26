import { calendarDate, calendarWindow } from '../../packages/core/src';
import { createSwissEphemeris } from '../../packages/ephemeris-swiss/src';
import {
  createVedicTodayEngine,
  createVedicWeekEngine,
  createVedicMonthEngine,
} from '../../packages/engine-vedic/src';
import { createWesternHoroscopeEngine } from '../../packages/engine-western/src';
import { createNumerologyEngine } from '../../packages/engine-numerology/src';
import {
  composePeriod,
  projectPeriod,
  fromNumerology,
  fromWesternHoroscope,
  fromVedicToday,
  combinedWeekSignals,
  fromVedicMonth,
  type PeriodKind,
  type ComposePeriodInput,
} from '../../packages/interpretation/src';
import type { profiles } from './fixtures';

export const city = (zone: string) =>
  zone === 'Asia/Kolkata'
    ? { timeZone: zone, latitude: 12.97, longitude: 77.59 }
    : { timeZone: zone, latitude: 34.05, longitude: -118.24 };
export async function makeHarness() {
  const port = await createSwissEphemeris();
  const day = createVedicTodayEngine(port),
    week = createVedicWeekEngine(port),
    month = createVedicMonthEngine(port),
    western = createWesternHoroscopeEngine(port),
    numbers = createNumerologyEngine('admin');
  return (
    person: (typeof profiles)[number],
    localDate: string,
    period: PeriodKind,
    zone: string,
  ) => {
    const input = { ...person, localDate, timingCity: city(zone) };
    const v =
      period === 'day'
        ? day.computeFacts(input)
        : period === 'week'
          ? week.computeFacts(input)
          : month.computeFacts(input);
    const vs =
      'segments' in v
        ? fromVedicToday(v)
        : 'days' in v
          ? combinedWeekSignals(v, zone, (date) =>
              fromWesternHoroscope(western.computeFacts({
                ...person, localDate: date, period: 'day', viewerTimeZone: zone,
              })).signals,
            )
          : fromVedicMonth(v);
    const w = western.computeFacts({
      ...person,
      localDate,
      period,
      viewerTimeZone: zone,
    });
    const n = numbers.computeFacts({
      system: 'pythagorean',
      birthDate: calendarDate({ instantUtc: person.birthInstantUtc, timeZone: person.timeZone }),
      targetDate: localDate,
    });
    const ns = fromNumerology(n, calendarWindow(localDate, period, zone)),
      ws = fromWesternHoroscope(w);
    const signals = [...vs.signals, ...ws.signals, ...ns.signals];
    const render = (
      locale: ComposePeriodInput['locale'],
      history: ComposePeriodInput['history'] = [],
    ) =>
      composePeriod({
        period,
        localDate,
        timeZone: zone,
        personId: person.name,
        locale,
        history,
        signals,
        tier: vs.tier,
        tones: { ...vs.tones, ...ws.tones, ...ns.tones },
        approvedReadingIds: new Set(
          signals.flatMap((s) => (s.readingId ? [s.readingId] : [])),
        ),
      });
    const reading = render('en');
    return {
      render,
      facts: { v, w: w.admin, n: n.admin },
      signals,
      reading,
      visible: projectPeriod(reading),
    };
  };
}
