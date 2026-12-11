import { describe, expect, it } from 'vitest';
import { resolveBirth } from '@bhava360/core';
import { homeAreaDay, type HomeAreaTrace } from './home-life-areas';
import { getVedicEngine } from './runtime';

const city = { latitude: 12.9716, longitude: 77.5946, timeZone: 'Asia/Kolkata' };
const dates = ['surya', 'shiva', 'subrahmanya', 'vishnu', 'dakshinamurthy', 'lakshmi', 'hanuman'];

async function practices(index: number, overrides: Partial<Parameters<typeof homeAreaDay>[0]> = {}) {
  const instantUtc = resolveBirth('2026-12-' + String(6 + index).padStart(2, '0'), '08:00', city.timeZone);
  const engine = await getVedicEngine();
  const day = engine.computePanchang({ ...city, instantUtc });
  const traces: HomeAreaTrace[] = [];
  const result = homeAreaDay({
    options: { areas: ['work'], topics: [], area: 'work' }, day,
    today: { segments: [], tithiClass: 'Rikta' },
    vishti: [], next: null, locale: 'en', instantUtc, timeZone: city.timeZone,
    hasBirthTime: true, sadeSati: false, child: false, moonUncertain: false,
    trace: trace => traces.push(trace),
    ...overrides,
  });
  return { result, trace: traces[0] };
}

describe('Home weekday practices', () => {
  it.each(dates.map((deity, index) => [index, deity] as const))('fills the five cards on weekday %s', async (index, deity) => {
    const { result, trace } = await practices(index);
    expect(result.weekdayIndex).toBe(index);
    expect(result.practices.every(row => row?.title && row.detail)).toBe(true);
    expect(result.practices[1]?.title).toContain('11');
    expect(trace.remedyRules).toContain('v14-rem-deity-' + deity);
    expect(result).not.toHaveProperty('remedyRules');
    expect(JSON.stringify(result.practices)).not.toMatch(/shanaishcharaya|rahu|ketu/i);
  });

  it.each(['work', 'business', 'family', 'love', 'study', 'money', 'health', 'tough'] as const)(
    'localizes child practices for %s', async area => {
      for (const locale of ['kn', 'hi'] as const) {
        const { result } = await practices(4, { options: { areas: [area], topics: [], area }, locale, child: true });
        expect(result.practices.every(Boolean)).toBe(true);
        expect(result.practices[1]?.title).toMatch(/5/);
        expect(result.practices[0]?.title).not.toMatch(/Dakshinamurthy/);
      }
    });

  it('requires Jupiter as main lord for the work-specific kind act', async () => {
    const jupiter = await practices(1, { mainLord: 'jupiter' });
    const mars = await practices(1, { mainLord: 'mars' });
    expect(jupiter.trace.remedyRules).toContain('v14-rem-kind-work');
    expect(mars.trace.remedyRules).not.toContain('v14-rem-kind-work');
  });

  it('uses the weekday’s deity in a Tough phase explanation', async () => {
    const { result } = await practices(6, {
      options: { areas: ['tough'], topics: [], area: 'tough' }, sadeSati: true, saturnPhase: 'middle',
    });
    expect(result.practiceWhy).toMatch(/^Saturday is Saturn's day/);
    expect(result.practiceWhy).toContain('middle phase');
    expect(result.practiceWhy).not.toContain('Monday');
  });

  it.each(['rising', 'middle', 'closing'] as const)('requires a certain Moon for the %s phase', async saturnPhase => {
    const options = { area: 'tough', areas: ['tough'], topics: [] } as const;
    const setup = { options: { ...options, areas: [...options.areas], topics: [] }, sadeSati: true, saturnPhase };
    const certain = await practices(1, setup);
    const uncertain = await practices(1, { ...setup, moonUncertain: true });
    expect(certain.result.season.saturnTitle).toBeTruthy();
    expect(uncertain.result.season.saturnTitle).toBeUndefined();
    expect(uncertain.trace.remedyRules.some(id => id.includes('sati'))).toBe(false);
  });
});
