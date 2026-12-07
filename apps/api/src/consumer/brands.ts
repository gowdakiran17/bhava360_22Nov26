import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { glossaryTerm } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { brandsCatalogue } from '../../../../packages/i18n/src/brands';
import { brandCatalogue, carBrand, mobileBrand, mobileSlug, type BrandCategory, type BrandGroup } from './brands-data';
import { mobilePlacement } from './mobile-brand';
import { starForSound } from './brand-sounds';
import { activateCar, carActivationContext } from './car-activation';
import { invalid } from './common';
import type { HomeProfile } from './home';
import { homePhrasing } from './home-phrasing';
import { factsCache } from './facts-cache';
import { getVedicEngine } from './runtime';

const natalFacts = factsCache<ReturnType<Awaited<ReturnType<typeof getVedicEngine>>['computeFacts']>>(128);

export const brandsReadingId = 'vedic.muhurta.check-big-decision-muhurta-tara-support';
const groups = { support: 'good', neutral: 'neutral', caution: 'skip' } as const;
const unsupportedProse = /\b(?:could|might|will|unlucky|bad|inauspicious|scores?|percentages?|percent|count(?:s|ed|ing)?|formula|tara|stars?|nakshatras?|gems?|gemstones?|crystals?|remed(?:y|ies)|danger|doom(?:ed)?|fear|risk|guaranteed|destined)\b|ಎಣಿಕೆ|%|ಗಣನೆ|ಅಶುಭ|ನಕ್ಷತ್ರ|ಗಣಕ|ರತ್ನ|ಪರಿಹಾರ|गणना|गिनती|अशुभ|रत्न|नक्षत्र|उपाय/iu;
const signs = [
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
] as const;

export async function buildBrands(
  profile: HomeProfile,
  category: BrandCategory,
  locale: Locale,
  approvedRules: ReadonlySet<string>,
  enabled: boolean,
  environment: string,
  pin: string | null,
  now = new Date(),
  phrasingPort?: PhrasingPort,
  options?: { brand?: string | null; birthZone?: string },
) {
  const { timeZone } = profile;
  const slug = options?.brand;
  if (slug && !(category === 'cars' ? carBrand(slug) : category === 'mobiles' && mobileBrand(slug)))
    return invalid();
  let instantUtc = now.toISOString();
  if (pin !== null) {
    if (environment !== 'test' || !/^\d{4}-\d{2}-\d{2}$/.test(pin)) return invalid();
    try {
      instantUtc = resolveBirth(pin, '12:00', timeZone);
    } catch {
      return invalid();
    }
  }
  const localDate = calendarDate({ instantUtc, timeZone });
  const meta = { profileId: profile.id, name: profile.name, city: profile.city, timeZone, instantUtc, localDate, category };
  if (!enabled) return { ...meta, feed: null };

  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const natal = { latitude, longitude, birthInstantUtc, timePrecision, timeZone: options?.birthZone ?? timeZone };
  // Unknown-time car readings only need the manufacturer's static placement.
  const facts = category === 'cars' && timePrecision === 'unknown' ? null
    : await natalFacts([profile.id, natal], async () => (await getVedicEngine()).computeFacts(natal));
  if (category === 'cars') {
    const context = carActivationContext(facts);
    const cars = brandCatalogue.cars.map(({ row }) => {
      const { reading } = activateCar(row, context, locale);
      return { row, group: reading.activation?.band ?? null, reading };
    });
    return {
      ...meta,
      feed: {
        birthStar: null, rising: null, moon: null, timePrecision,
        birthInstantUtc: undefined,
        rows: cars.map(({ row, group, reading }) => ({
          row, group,
          placement: { star: reading.star, pada: reading.pada, sign: reading.sign, house: reading.activation?.house ?? null },
        })),
        carRising: context.natal?.chart.lagna ?? null,
        counts: { cars: brandCatalogue.cars.length, mobiles: brandCatalogue.mobiles.length },
        detail: cars.find(({ row }) => row[2] === slug)?.reading ?? null,
        intro: null, aiLine: null,
      },
    };
  }

  const vedic = await getVedicEngine();
  const { grahas, lagna } = facts!;
  let birthStar: typeof grahas.moon.nakshatra | null = grahas.moon.nakshatra;
  if (timePrecision === 'unknown') {
    const birthZone = options?.birthZone ?? timeZone;
    const day = calendarDate({ instantUtc: birthInstantUtc, timeZone: birthZone });
    const { startUtc, endUtc } = calendarWindow(day, 'day', birthZone);
    const end = new Date(Date.parse(endUtc) - 1000).toISOString();
    const edges = await natalFacts(['brands-birth-day', natal, birthZone], async () => {
      // Store an edge chart if the Moon crosses a star boundary on the birth date.
      const first = await vedic.computeFacts({ ...natal, timeZone: birthZone, timePrecision: 'known', birthInstantUtc: startUtc });
      if (first.grahas.moon.nakshatra.id !== grahas.moon.nakshatra.id) return first;
      return vedic.computeFacts({ ...natal, timeZone: birthZone, timePrecision: 'known', birthInstantUtc: end });
    });
    if (edges.grahas.moon.nakshatra.id !== birthStar.id) birthStar = null;
  }
  const approved = new Set(approvedRules);
  if (environment === 'test') approved.add(brandsReadingId);
  function groupForStar(star?: string) {
    const direction = birthStar && star && approved.has(brandsReadingId)
      ? vedic.compareBirthStar(birthStar, 'vedic.nakshatras.' + star) : null;
    const group: BrandGroup | null = direction ? groups[direction] : null;
    return group;
  }
  const rows = brandCatalogue[category].map(({ row }) => {
    const origin = starForSound(row[1]);
    return { row, group: groupForStar(origin?.star) };
  });
  const mobile = category === 'mobiles' ? rows.map(({ row: [name, sound], group }) => {
    const slug = mobileSlug(name);
    const placement = mobilePlacement(sound, lagna?.sign ?? null, locale);
    return { name, slug, sound, group, placement };
  }) : undefined;
  const { text } = brandsCatalogue(locale);
  const introCopy = rows.some(row => row.group !== null) ? text('brandsLiveIntro') : null;
  const intro = await homePhrasing(phrasingPort, profile.id, localDate, 'brands', locale, 'plain-home')(
    'intro', introCopy ? [introCopy] : [],
    { areaLabels: [] },
  );
  const aiLine = intro.aiLine && !unsupportedProse.test(intro.aiLine) ? intro.aiLine : null;
  const sign = (number: number) => glossaryTerm(signs[number - 1], locale);
  const rising = lagna ? sign(lagna.sign) : null;
  const moon = sign(grahas.moon.sign);
  return {
    ...meta,
    feed: {
      birthStar: birthStar ? glossaryTerm(birthStar.id.replace('vedic.nakshatras.', ''), locale) ?? birthStar.name : null,
      rising,
      moon,
      ...(mobile ? { mobile, mobileDetail: mobile.find(row => row.slug === slug) ?? null } : {}),
      birthInstantUtc: profile.birthInstantUtc,
      timePrecision: profile.timePrecision,
      rows,
      counts: { cars: brandCatalogue.cars.length, mobiles: brandCatalogue.mobiles.length },
      detail: null,
      intro: aiLine ?? introCopy,
      aiLine,
    },
  };
}

export type BrandsDTO = Awaited<ReturnType<typeof buildBrands>>;
