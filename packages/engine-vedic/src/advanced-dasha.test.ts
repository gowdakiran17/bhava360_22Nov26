import { utcNanoseconds, type EphemerisPort } from '@bhava360/core';
import { expect, it } from 'vitest';
import { loadCatalogue } from './catalogue';
import { computeChara } from './chara';
import { kalachakra } from './kalachakra';

const kb = loadCatalogue();
const epochMs = (utc: string) => Number(utcNanoseconds(utc) / 1000000n);
// Synthetic sign positions from kb/examples/other-dashas-reference.yaml, Scenario 1.
const input = { birthInstantUtc: '1999-01-20T08:30:00Z', timeZone: 'Asia/Kolkata',
  latitude: 12.9716, longitude: 77.5946, timePrecision: 'known', yearClock: 'mean-gregorian' } as const;
const positions: Record<string, number> = { sun: 4, moon: 100, mars: 133, mercury: 75,
  jupiter: 288, venus: 20, saturn: 173, meanNode: 231 };
const port = {
  ascendant: () => 0,
  longitude: (_jd: number, body: string) => ({ longitude: positions[body], flag: 'SEFLG_SWIEPH' }),
} as unknown as EphemerisPort;

it('matches the Narayana major and first child while keeping the child private', () => {
  const first = computeChara(port, kb, input, 'narayana').timeline![0];
  expect(first.sign).toBe('aries');
  expect(first.children[0]).toMatchObject({ sign: 'leo', visibility: 'admin-only' });
  expect(Math.abs(epochMs(first.endUtc) - epochMs('2003-01-20T07:46:48Z'))).toBeLessThan(2);
  expect(Math.abs(epochMs(first.children[0].endUtc) - epochMs('1999-05-22T02:26:24Z'))).toBeLessThan(2);
});

it('withholds the Kalachakra wheel outside admin and checks the reference dates', () => {
  expect(kalachakra(port, kb, input, false)).toBeNull();
  const first = kalachakra(port, kb, input, true)![0];
  expect(first.lord).toBe('libra');
  expect(Math.abs(epochMs(first.endUtc) - epochMs('2015-01-20T05:37:12Z'))).toBeLessThan(2);
  expect(Math.abs(epochMs(first.children![0].endUtc) - epochMs('2002-02-19T21:14:45.687Z'))).toBeLessThan(2);
});
