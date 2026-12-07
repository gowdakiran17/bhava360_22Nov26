import { describe, expect, it } from 'vitest';
import { catalogue } from '@bhava360/i18n';
import { buildNameDecision, firstNameSound, nameDecisionView, numerologyNameNumber } from './name-decision';
import { mobilePlacement } from './mobile-brand';
import type { HomeProfile } from './home';

const asha = {
  id: 'asha', name: 'Asha', city: 'Bengaluru', timeZone: 'Asia/Kolkata',
  birthInstantUtc: '1999-01-20T08:30:00Z', timePrecision: 'known', latitude: 12.9716, longitude: 77.5946,
} satisfies HomeProfile;

describe('name decision consumer projection', () => {
  it('uses the opening sound and the same Chaldean root as the report', async () => {
    expect(firstNameSound('Asha')).toMatchObject({ sound: 'A', star: 'krittika' });
    const body = { name: 'Asha', nameType: 'person', profileId: asha.id };
    const result = await buildNameDecision({ ...asha, timePrecision: 'unknown' }, body, 'en', true);
    expect(result).toMatchObject({ profileId: asha.id, result: {
      name: 'Asha', number: numerologyNameNumber('Asha'), origin: { star: 'Krittika', house: null }, needsBirthTime: true,
    } });
    expect(JSON.stringify(result)).not.toMatch(/ruleIds|normalizedSpelling|compound|chain|score|%/);
    await expect(buildNameDecision(asha, { ...body, profileId: 'dev' }, 'en', false)).rejects.toThrow('invalid');
  });

  it.each([['kn', 'ಆಶಾ'], ['hi', 'आशा']] as const)('returns a confirmation preview for %s', async (locale, name) => {
    const result = await buildNameDecision(asha, { profileId: asha.id, nameType: 'person', name }, locale, false);
    expect(result).toMatchObject({ preview: 'AASHAA' });
    expect(result).not.toHaveProperty('result');
    const view = nameDecisionView(asha, name, 5, null, locale);
    expect(view.result.planet).toBe(catalogue(locale).chartMercury);
  });
});

it('uses the mobile brand sound, withholding houses when rising is unknown', () => {
  const known = mobilePlacement('Sam', 2, 'en');
  expect(known).toMatchObject({ star: 'Shatabhisha', sign: 'Aquarius', house: 10 });
  expect(mobilePlacement('Sam', 3, 'en')?.house).toBe(9);
  expect(mobilePlacement('Sam', null, 'en')?.house).toBeNull();
});
