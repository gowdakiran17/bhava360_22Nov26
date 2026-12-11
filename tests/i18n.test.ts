import { describe, expect, it } from 'vitest';
import { accountPremiumCopy, dashaCatalogue } from '../packages/i18n/src';
import { brandsCatalogueStrings } from '../packages/i18n/src/brands';
import { catalogues, catalogue, chartDetailsCatalogue, chartDivisionCatalogue, decisionsPremiumCatalogue, notificationsCatalogue } from '../packages/i18n/src';

const keys = Object.keys(catalogues.en);
function missing(strings: Record<string, string>) {
  return keys.filter(key => !strings[key]?.trim());
}

describe.each(['kn', 'hi'] as const)('%s catalogue', locale => {
  it('contains every required English key', () => {
    expect(missing(catalogues[locale])).toEqual([]);
  });
  it('detects an omitted translation', () => {
    const { footer, ...incomplete } = catalogues[locale];
    expect(missing(incomplete)).toContain('footer');
  });
});
it('resolves disabled locales to English', () => {
  expect(catalogue('te')).toBe(catalogues.en);
});

it.each(['en', 'kn', 'hi'] as const)('covers Decision checks and Premium in %s', locale => {
  const strings = decisionsPremiumCatalogue(locale);
  expect(Object.keys(strings).sort()).toEqual(Object.keys(decisionsPremiumCatalogue('en')).sort());
  expect(Object.values(strings).every(value => value.trim().length > 0)).toBe(true);
});


it.each(['en', 'kn', 'hi'] as const)('covers chart division copy in %s', locale => {
  const strings = chartDivisionCatalogue(locale);
  expect(Object.keys(strings).sort()).toEqual(Object.keys(chartDivisionCatalogue('en')).sort());
  expect(Object.values(strings).every(value => value.trim().length > 0)).toBe(true);
});

it.each(['en', 'kn', 'hi'] as const)('covers Notifications in %s', locale => {
  const strings = notificationsCatalogue(locale);
  expect(Object.keys(strings).sort()).toEqual(Object.keys(notificationsCatalogue('en')).sort());
  expect(Object.values(strings).every(value => value.trim().length > 0)).toBe(true);
});

it.each(['en', 'kn', 'hi'] as const)('covers chart details copy in %s', locale => {
  const strings = chartDetailsCatalogue(locale);
  expect(Object.keys(strings).sort()).toEqual(Object.keys(chartDetailsCatalogue('en')).sort());
  expect(Object.values(strings).every(value => value.trim().length > 0)).toBe(true);
});

it('keeps retired chart terminology, brand spellings and placeholders out of Kannada copy', () => {
  const strings = {
    ...catalogues.kn,
    ...accountPremiumCopy.kn,
    ...brandsCatalogueStrings('kn'),
    ...chartDetailsCatalogue('kn'),
    ...chartDivisionCatalogue('kn'),
    ...dashaCatalogue('kn'),
    ...decisionsPremiumCatalogue('kn'),
    ...notificationsCatalogue('kn'),
  };
  expect(Object.entries(strings).filter(([, value]) =>
    /ಭಾವ360|ಭಾವ೩೬೦|ಕುಂಡಲಿ|ಜನ್ಮನಕ್ಷೆ|TODO-native-review/u.test(value),
  )).toEqual([]);
});
