import type { Locale } from '@bhava360/i18n';
import { brandsCatalogue } from '../../../../../packages/i18n/src/brands';
import { activateCar, carActivationContext, carRuleChain } from '../../../../api/src/consumer/car-activation';
import { brandCatalogue, carBrand } from '../../../../api/src/consumer/brands-data';
import { evaluateCarD16, type VehicleComfort } from '../../../../api/src/consumer/car-d16';
import { getSwissEphemeris, getVedicEngine } from '../../../../api/src/consumer/runtime';
import type { CarRow } from '../../../../api/src/consumer/car-reading';
import { ComfortCard, ComfortCompactRow, ComfortExplainer, ComfortTrace } from './car-brands';
import { Brands } from './brands';
import { groups, type BrandsDisplay, type Screen } from './display';
import { mobiles, profile } from './sample';

export const sampleBirth = {
  latitude: 12.9716, longitude: 77.5946, birthInstantUtc: '1999-01-20T08:30:00Z',
  timeZone: profile.zone, timePrecision: 'known',
} as const;

export async function SampleBrands({ locale, screen, explicitLocale, base, sampleLink }: {
  locale: Locale;
  screen: Screen;
  explicitLocale?: boolean;
  base?: string;
  sampleLink?: boolean;
}) {
  if (screen === 'comfort-states') {
    const facts = (await getVedicEngine()).computeFacts(sampleBirth);
    const { comfort, trace } = evaluateCarD16(facts, sampleBirth, await getSwissEphemeris());
    const { text } = brandsCatalogue(locale);
    const same = { state: 'shown', venusIsFourthLord: false, hiddenReason: null } as const;
    const states: readonly { label: Parameters<typeof text>[0]; reading: VehicleComfort | null }[] = [
      { label: 'brandsV3ComfortGalleryGood', reading: comfort },
      { label: 'brandsV3ComfortGallerySteady', reading: { ...same, band: 'steady', modifier: [], checks: [
        { factor: 1, planet: 'venus', tone: 'neutral', dignity: 'neutral' },
        { factor: 2, planet: 'sun', tone: 'good', dignity: 'friendly' },
      ] } },
      { label: 'brandsV3ComfortGalleryCare', reading: { ...same, band: 'take_care', modifier: [{ planet: 'saturn', contact: 'venus' }], checks: [
        { factor: 1, planet: 'venus', tone: 'strained', dignity: 'enemy' },
        { factor: 2, planet: 'sun', tone: 'strained', dignity: 'debilitated' },
      ] } },
      { label: 'brandsV3ComfortGalleryHidden', reading: { state: 'hidden', band: null, checks: [], venusIsFourthLord: false,
        modifier: [], hiddenReason: 'approximate_time' } },
    ];
    return <Brands locale={locale} screen={screen} brandName={text('brandsV3ComfortTitle')} explicitLocale={explicitLocale}
      base={base} data={null} carV3={{ person: profile.name, sample: true }} galleryContent={<div className="car-list car-comfort-gallery">
        {states.map(({ label, reading }, index) => reading && <section key={label}>
          <p className="car-eyebrow">{text(label)}</p>
          <ComfortCard comfort={reading} locale={locale} id={index === 0 ? 'vehicle-comfort' : `vehicle-comfort-state-${index}`} timeHref={'/more/me/family' + (locale !== 'en' || explicitLocale ? '?lang=' + locale : '')} />
        </section>)}
        <section><p className="car-eyebrow">{text('brandsV3ComfortGalleryCompact')}</p>
          <ComfortCompactRow comfort={comfort} locale={locale} href="#vehicle-comfort" />
        </section>
        <section className="car-card car-comfort"><ComfortExplainer locale={locale} open /></section>
        <ComfortTrace trace={trace} locale={locale} />
      </div>} />;
  }
  const row = carBrand(screen === 'unknown-time' ? 'toyota' : screen);
  if (screen === 'cars' || row) {
    const facts = screen === 'unknown-time' ? null : (await getVedicEngine()).computeFacts(sampleBirth);
    const context = carActivationContext(facts);
    const { comfort, trace: comfortTrace } = evaluateCarD16(facts, sampleBirth, facts ? await getSwissEphemeris() : null);
    if (row) {
      const { reading } = activateCar(row, context, locale);
      return <Brands locale={locale} screen={screen} brandName={reading.name} explicitLocale={explicitLocale} base={base}
        data={null} sampleLink={sampleLink} carV3={{ comfort, comfortTrace, person: profile.name, reading, sample: true, ruleChain: carRuleChain(row, facts) }} />;
    }
    const rows: CarRow[] = brandCatalogue.cars.map(({ row }) => {
      const { reading } = activateCar(row, context, locale);
      const { name, star, activation } = reading;
      return { name, star, related: activation?.related, slug: row[2]!, band: activation?.band ?? null, house: activation?.house ?? null, hit: activation?.hit ?? null };
    });
    return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={null}
      sampleLink={sampleLink} carV3={{ comfort, comfortTrace, person: profile.name, rows, rising: context.natal?.chart.lagna, sample: true }} />;
  }
  const { text } = brandsCatalogue(locale);
  const data: BrandsDisplay = {
    person: { name: profile.name, profileLabel: text('brandsProfile'), birthStar: text('brandsBirthStar') },
    rows: screen === 'mobiles'
      ? groups.flatMap(group => mobiles[group].map(([name, sound, note]) => ({ row: [name, sound], group, note })))
      : [],
    intro: text('brandsLiveIntro'),
    aiLine: null,
    sample: true,
  };
  return <Brands locale={locale} screen={screen} explicitLocale={explicitLocale} base={base} data={data} />;
}
