import { resolveBirth } from '../packages/core/src';
import { buildChart } from '../apps/api/src/consumer/chart';

const timeZone = 'Asia/Kolkata';
const fixtures = await Promise.all(([
  ['asha', 'Asha', 'Bengaluru', 12.9716, 77.5946, '1999-01-20', '14:00', 'known'],
  ['dev', 'Dev', 'Chennai', 13.0827, 80.2707, '1995-01-05', '12:00', 'unknown'],
] as const).map(async ([id, name, city, latitude, longitude, day, time, timePrecision]) => {
  return buildChart({
    id, name, city, latitude, longitude, timeZone, timePrecision,
    birthInstantUtc: resolveBirth(day, time, timeZone),
  }, 'en', new Set(), true, 'test', '2026-12-03');
}));
process.stdout.write(JSON.stringify(fixtures));
