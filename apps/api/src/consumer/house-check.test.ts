import { expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { reading } from '@bhava360/interpretation';
import { buildHouseCheck } from './house-check';

const body = { profileId: 'asha', facing: 'north', number: '12', month: '2028-02' };
const door = 'vastu.entrances.north';
const number = 'numerology.ank-jyotish.root-3';
const access = { vastu: true, numerology: true, approved: new Set([door, number]) };
it.each(['en', 'kn', 'hi'] as const)('applies independent house approval gates in %s', locale => {
  const result = buildHouseCheck('asha', body, locale, access);
  expect(result.entrance).toBe(reading('vastu', door, locale));
  expect(result.numberReading).toBeTruthy();
  expect(result.numberReading).toBe(reading('numerology', number, locale));
  expect(result.to).toBe('2028-02-29');
  expect(JSON.stringify(result)).not.toMatch(/vastu\.|ank-jyotish|root-|approval|score/);
  for (const flags of [{ ...access, approved: new Set<string>() }, { ...access, vastu: false, numerology: false }]) {
    expect(buildHouseCheck('asha', body, locale, flags)).toMatchObject({
      entrance: catalogue(locale).houseUnavailable, numberReading: null,
    });
  }
  const east = buildHouseCheck('asha', { ...body, facing: 'east' }, locale, access);
  expect(east.entrance).toBe(catalogue(locale).houseUnavailable);
  expect(east.observation).toBe(catalogue(locale).houseMorning);
});

it('rejects other profiles, invalid dates, directions and numbers', () => {
  for (const change of [{ profileId: 'dev' }, { month: '2026-13' }, { facing: 'center' }, { number: '0' }, { number: '1e8' }])
    expect(() => buildHouseCheck('asha', { ...body, ...change }, 'en', access)).toThrow();
});
