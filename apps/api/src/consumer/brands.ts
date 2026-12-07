import { calendarDate, calendarWindow, resolveBirth } from '@bhava360/core';
import { glossaryTerm, label } from '@bhava360/interpretation';
import type { Locale } from '@bhava360/i18n';
import type { PhrasingPort } from '@bhava360/ai';
import { brandsCatalogue } from '../../../../packages/i18n/src/brands';
import { brandCatalogue, brandModels, carBrand, type BrandCategory, type BrandGroup } from './brands-data';
import { carNakshatraName, resolveCarNakshatra, starForSound } from './brand-sounds';
import { buildDates } from './dates';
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
  if (slug && (category !== 'cars' || !carBrand(slug))) return invalid();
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

  const vedic = await getVedicEngine();
  const { latitude, longitude, birthInstantUtc, timePrecision } = profile;
  const natal = { latitude, longitude, birthInstantUtc, timePrecision, timeZone: options?.birthZone ?? timeZone };
  const { grahas, lagna } = await natalFacts([profile.id, natal], () => vedic.computeFacts(natal));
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
    const origin = category === 'cars' ? resolveCarNakshatra(row) : starForSound(row[1]);
    return { row, group: groupForStar(origin?.star) };
  });
  const { common, text } = brandsCatalogue(locale);
  const introCopy = rows.some(row => row.group !== null) ? text('brandsLiveIntro') : null;
  const intro = await homePhrasing(phrasingPort, profile.id, localDate, 'brands', locale, 'plain-home')(
    'intro', introCopy ? [introCopy] : [],
    { areaLabels: [] },
  );
  const aiLine = intro.aiLine && !unsupportedProse.test(intro.aiLine) ? intro.aiLine : null;
  const sign = (number: number) => glossaryTerm(signs[number - 1], locale);
  const rising = lagna ? sign(lagna.sign) : null;
  const moon = sign(grahas.moon.sign);
  const models = category === 'cars' ? Object.fromEntries(Object.entries(brandModels).map(([key, list]) =>
    [key, list?.map(([name, sound, style]) => [name, sound, style, groupForStar(starForSound(sound)?.star) ?? undefined] as const) ?? []])) : null;
  const selected = slug ? rows.find(({ row }) => row[3] === slug) : undefined;
  const origin = selected && resolveCarNakshatra(selected.row);
  const brandNakshatra = origin ? { name: carNakshatraName(origin.star, locale), pada: origin.pada } : null;
  const whyKeys = { good: 'brandsWhyGood', neutral: 'brandsWhyNeutral', skip: 'brandsWhySkip' } as const;
  const whyCopy = selected?.group ? text(whyKeys[selected.group])
    .replace('{sound}', selected.row[1]).replace('{name}', selected.row[0]) : null;
  const whyResult = whyCopy ? await homePhrasing(phrasingPort, profile.id, localDate, 'brands', locale, 'plain-home')(
    'detail-' + slug, [whyCopy], { areaLabels: [] },
  ) : null;
  const whyAi = whyResult?.aiLine && !unsupportedProse.test(whyResult.aiLine) ? whyResult.aiLine : null;
  const colours = selected ? {
    rising: rising ? text(lagna?.sign === 2 || lagna?.sign === 7 ? 'brandsVenusColour' : 'brandsLiveRisingColour')
      .replace('{sign}', rising).replace('{planet}', common.chartVenus) : null,
    moon: timePrecision !== 'unknown' && moon
      ? text(grahas.moon.sign === 10 || grahas.moon.sign === 11 ? 'brandsSaturnColour' : 'brandsLiveMoonColour')
        .replace('{sign}', moon).replace('{planet}', common.chartSaturn)
      : null,
  } : null;
  const day = selected && birthStar ? await brandBuyingDay() : null;
  async function brandBuyingDay() {
    const through = new Date(localDate + 'T00:00:00Z');
    through.setUTCDate(through.getUTCDate() + 4);
    const dates = await buildDates(profile, {
      activity: 'vehicle-purchase', from: localDate, to: through.toISOString().slice(0, 10),
    }, locale, approvedRules, enabled, environment, pin, now);
    const supportive = label('tone/Supportive', locale);
    const care = label('tone/Take care', locale);
    const cutoff = pin ? Date.parse(calendarWindow(localDate, 'day', timeZone).startUtc) : now.getTime();
    const windows = dates.feed?.windows.filter(window => Date.parse(window.startLocal) >= cutoff) ?? [];
    const isToday = (window: typeof windows[number]) => window.startLocal.startsWith(localDate);
    const range = ({ startLocal, endLocal }: typeof windows[number]) => ({ start: startLocal, end: endLocal });
    const avoid = windows.find(window => isToday(window) && window.localized_tone === care);
    const alternatives = new Map<string, ReturnType<typeof range>>();
    for (const window of windows) {
      const date = window.startLocal.slice(0, 10);
      if (!isToday(window) && window.localized_tone === supportive && !alternatives.has(date)) {
        alternatives.set(date, range(window));
      }
    }
    return {
      windows: windows.filter(window => isToday(window) && window.localized_tone === supportive).slice(0, 3).map(range),
      avoid: avoid ? range(avoid) : null,
      alternatives: [...alternatives.values()].slice(0, 2),
    };
  }
  return {
    ...meta,
    feed: {
      birthStar: birthStar ? glossaryTerm(birthStar.id.replace('vedic.nakshatras.', ''), locale) ?? birthStar.name : null,
      rising,
      moon,
      birthInstantUtc: profile.birthInstantUtc,
      timePrecision: profile.timePrecision,
      rows,
      models,
      counts: { cars: brandCatalogue.cars.length, mobiles: brandCatalogue.mobiles.length },
      detail: selected ? { why: whyAi ?? whyCopy, ai: Boolean(whyAi), brandNakshatra, colours, day } : null,
      intro: aiLine ?? introCopy,
      aiLine,
    },
  };
}

export type BrandsDTO = Awaited<ReturnType<typeof buildBrands>>;
