import { expect, it } from 'vitest';
import { profiles } from './fixtures';
import { makeHarness } from './harness';

it('uses the local numerology birthday for a 02:00 IST birth on Dev’s date', async () => {
  const dev = profiles.find((p) => p.name === 'Dev')!;
  const read = await makeHarness();
  const { facts } = read(
    { ...dev, birthInstantUtc: '1995-01-04T20:30:00Z', timePrecision: 'known' },
    '2026-11-30', 'day', 'America/Los_Angeles',
  );
  expect(facts.n.metrics.birthday.value).toBe(5);
});
