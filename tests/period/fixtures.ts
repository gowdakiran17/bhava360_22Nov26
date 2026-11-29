import type { VedicTodayInput } from '../../packages/engine-vedic/src';
import calendar from './dates.json';
import natal from '../golden/western.json';

type Person = Pick<
  VedicTodayInput,
  'timeZone' | 'timePrecision' | 'latitude' | 'longitude' | 'birthInstantUtc'
> & { name: string };
export const profiles: Person[] = natal.charts.slice(0, 5).map((chart) => ({
  name: chart.name,
  birthInstantUtc: chart.birthInstantUtc,
  latitude: chart.latitude,
  longitude: chart.longitude,
  timeZone: chart.timeZone,
  timePrecision:
    chart.name === 'Dev' ? ('unknown' as const) : ('known' as const),
}));
export const tierCAsha = { ...profiles[0], timePrecision: '±1 h' as const };
export const dates = calendar.dates;
export const zones = ['Asia/Kolkata', 'America/Los_Angeles'] as const;
