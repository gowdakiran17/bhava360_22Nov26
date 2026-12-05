import { kbJson } from '@bhava360/core/kb-json';
import {
  localizedList,
  areaList,
  birthEpoch,
  startOfCivilDay,
  resolveBirth,
  localDayBounds,
  utcAtJulianDay,
  utcNanoseconds,
  localScheduleTime,
  type EphemerisPort,
} from '@bhava360/core';
import type { VedicInput } from './index';
import { loadCatalogue } from './catalogue';
import { firstCrossing } from './lunar-calendar';
import { periodsFromSeed } from './vimshottari';
import { birthWindow, type TimePrecision } from './dasha-common';
import { ashtakavarga } from './ashtakavarga';
import { createVedicDashaWindowEngine } from './dasha-window';
import { vedhaAt, transitBindus } from './gochara';
import { personalElection, electionPolicy } from './muhurta';
import { panchangToneContext } from './panchang';
import {
  dailyActivities,
  dailyWindows,
  hasFastChange,
  type DailyTimingPolicy,
} from './vedic-today-windows';
import { horizonEvent } from './panchang-day';
import { angleCuts, motion, type Graha } from './transit-windows';
import {
  bodies,
  planets,
  defaults,
  distance,
  rule,
  resource,
} from './strength-chart';

export interface VedicTodayInput extends Omit<VedicInput, 'timePrecision'> {
  timePrecision: TimePrecision;
  localDate: string;
  timingCity: Pick<VedicInput, 'latitude' | 'longitude' | 'timeZone'>;
}
type Tone = 'Supportive' | 'Steady' | 'Take care';
type Direction = 'support' | 'neutral' | 'caution';
export function commonData() {
  return kbJson('admin/catalog');
}
const sign = (lon: number) => Math.floor(lon / 30);
// Bhava360 synthesis: the leading lunar factor breaks disagreement. Secondary
// testimony breaks a neutral result; unavailable testimony has no vote.
interface DayFactors {
  waxing: boolean;
  chandra: Direction | null;
  tara: Direction | null;
  janma: boolean;
  eighth: boolean;
  relieved: boolean;
  difficultTithi: boolean;
  bav: Direction | null;
  linked: boolean;
  lagnaHouse: number | null;
}
export function personalDayTone({
  waxing,
  chandra,
  tara,
  janma,
  eighth,
  relieved,
  difficultTithi,
  bav,
  linked,
  lagnaHouse,
}: DayFactors): Tone {
  if (eighth && relieved) return 'Steady';
  if (eighth && (tara === 'caution' || difficultTithi)) return 'Take care';
  if (janma) return 'Steady';
  const vote = (d: Direction | null) =>
    d === 'support' ? 1 : d === 'caution' ? -1 : 0;
  const lunar = waxing
    ? 2 * vote(chandra) + vote(tara)
    : vote(chandra) + 2 * vote(tara);
  const combined = lunar + vote(bav);
  if (!combined && tara === 'caution') return 'Steady';
  const result =
    combined ||
    (linked ? 1 : 0) ||
    (lagnaHouse !== null && [1, 4, 5, 7, 9, 10].includes(lagnaHouse) ? 1 : 0);
  return result > 0 ? 'Supportive' : result < 0 ? 'Take care' : 'Steady';
}
export function antarRulership(
  lord: string,
  signLord: string,
  starLord: string,
  weekdayLord: string | null,
) {
  return Object.entries({
    sign: signLord,
    star: starLord,
    weekday: weekdayLord,
  })
    .filter(([, ruler]) => ruler === lord)
    .map(([link]) => link);
}
export function createVedicTodayEngine(
  port: EphemerisPort,
  dashas = createVedicDashaWindowEngine(port),
) {
  const kb = loadCatalogue(),
    common = commonData().resources;
  const policy = common['modules/home/day.yaml'] as DailyTimingPolicy & {
    profile: string;
    over_natal_areas: Partial<Record<Graha, string>>;
    factors: { sav: { minimum: number }; tithi: { classes: string[] } };
    chandrashtama_copy: { rule_id: string };
  };
  const tiers =
    common['shared/confidence/birth-time-tiers.yaml'].declared_precision;
  const matrix = common['shared/confidence/output-matrix.yaml'].rows;
  const election = electionPolicy(kb);
  const signs: { id: string; lord: string }[] = resource(
    kb,
    'signs/catalog',
  ).signs;
  const kakshya = rule(kb, 'strength-ashtakavarga.kakshya').calculation;
  const bindus = resource(kb, 'strength/ashtakavarga/bindu');
  const weekdays = [
    'sun',
    'moon',
    'mars',
    'mercury',
    'jupiter',
    'venus',
    'saturn',
  ];
  const areas: Record<string, { houses: number[] }> = resource(
    kb,
    'transits/qualifiers',
  ).areas;
  const star = (lon: number) => Math.floor((lon * 3600) / kb.widths.nakshatra);
  const edges = [
    ...new Set([
      ...Array.from({ length: 12 }, (_, i) => 30 * i),
      ...Array.from(
        { length: 96 },
        (_, i) => (i * kakshya.width_arcminutes) / 60,
      ),
      ...kb.nakshatras.map((_, i) => (i * kb.widths.nakshatra) / 3600),
    ]),
  ];

  // Adjacent days use the same birth-window Antar periods.
  let lastAntar: {
    key: string;
    rows: { lord: string; start: bigint; end: bigint }[][];
  } | undefined;

  function toneFacts(input: VedicTodayInput, anchorOnly = false) {
    const { localDate, timingCity: city } = input;
    const {
      epoch,
      bounds: [lo, hi],
    } = birthWindow(input);
    if (
      !(
        Math.abs(input.latitude) < 90 &&
        Math.abs(input.longitude) <= 180 &&
        Math.abs(city.latitude) <= 90 &&
        Math.abs(city.longitude) <= 180
      )
    )
      throw new RangeError('Invalid birthplace or timing city');
    const tier: 'A' | 'B' | 'C' =
      tiers[
        input.timePrecision === 'known'
          ? 'exact'
          : input.timePrecision === 'approximate'
            ? '±15 min'
            : input.timePrecision
      ].tier;
    const { start, end, weekday } = localDayBounds(
      startOfCivilDay(localDate, city.timeZone),
      city.timeZone,
    );
    const rise = horizonEvent(
      port,
      { start, end },
      'sun',
      'rise',
      city.latitude,
      city.longitude,
      kb.observer.elevation_default_m,
      'apparent-upper-limb',
    );
    const anchor =
      rise ??
      birthEpoch(
        resolveBirth(localDate, '12:00', city.timeZone),
        city.timeZone,
        'known',
      ).jdUt;
    const panchang = panchangToneContext(port, kb, {
      ...city,
      instantUtc: utcAtJulianDay(anchor),
      nodeType: input.nodeType,
    }, !anchorOnly);
    const tithi = panchang.tithi,
      tithiClass = policy.factors.tithi.classes[(tithi - 1) % 5] as string;
    function bodyAt(t: number, g: Graha) {
      const p =
        input.nodeType === 'true' && (g === 'rahu' || g === 'ketu')
          ? port.longitude(t, 'trueNode', 'lahiri')
          : motion(port, t, g);
      if (p.flag !== panchang.convention.ephemerisFlag)
        throw new Error('Mixed ephemerides in Vedic Today');
      return input.nodeType === 'true' && g === 'ketu'
        ? { ...p, longitude: (p.longitude + 180) % 360 }
        : p;
    }
    const natal: Partial<Record<Graha, number>> = {};
    for (const g of tier === 'C' ? ['moon' as const] : bodies) {
      const times = [lo, epoch.jdUt, hi];
      // Include a retrograde turning point even if both ends occupy the same sign.
      if (bodyAt(lo, g).speed * bodyAt(hi, g).speed < 0) {
        const negative = bodyAt(lo, g).speed < 0;
        times.push(
          firstCrossing(lo, hi, (t) => bodyAt(t, g).speed < 0 !== negative),
        );
      }
      const values = times.map((t) => sign(bodyAt(t, g).longitude));
      if (values.every((v) => v === values[0])) natal[g] = values[0];
    }
    const natalStar = star(bodyAt(epoch.jdUt, 'moon').longitude);
    const stableStar = [lo, hi].every(
      (t) => star(bodyAt(t, 'moon').longitude) === natalStar,
    );
    let totals: number[] | null = null;
    let rising: number | null = null;
    if (matrix.sav[tier] === 'show') {
      const asc = (t: number) =>
        sign(port.ascendant(t, input.latitude, input.longitude, 'lahiri'));
      const r = asc(epoch.jdUt);
      const samples = [lo, hi];
      for (let t = lo + 1 / 1440; t < hi; t += 1 / 1440) samples.push(t);
      if (samples.every((t) => asc(t) === r)) rising = r;
      if (rising !== null && planets.every((g) => natal[g] !== undefined))
        totals = ashtakavarga(
          kb,
          { rising, sign: natal as Record<string, number>, signs },
          defaults,
        )!.sav;
    }
    const cuts = new Set([start, end]);
    if (!anchorOnly) {
      angleCuts(
        start,
        end,
        1,
        (t) => bodyAt(t, 'moon').longitude,
        edges,
        (t) => {
          if (t > start && t < end) cuts.add(t);
        },
      );
    }
    // Part 28 coarsens uncertain dates. Require the same Antar lord at both
    // birth-window limits before using its rulership for this instant.
    let antarLimits: NonNullable<typeof lastAntar>['rows'] = [];
    if (stableStar && tier !== 'C') {
      const key = JSON.stringify([lo, hi, natalStar, panchang.convention.ephemerisFlag]);
      if (lastAntar?.key !== key) {
        const years = Number(kb.periods.year_days[kb.periods.default_year]);
        const rows = [lo, hi].map((birth) => {
          const progress = (bodyAt(birth, 'moon').longitude * 3600) / kb.widths.nakshatra;
          return periodsFromSeed(kb, birth, natalStar, progress % 1, years, 1)
            .timeline.flatMap((period) => (period.children ?? []).map(({ lord, startUtc, endUtc }) =>
              ({ lord, start: utcNanoseconds(startUtc), end: utcNanoseconds(endUtc) }),
            ));
        });
        lastAntar = { key, rows };
      }
      antarLimits = lastAntar.rows;
    }
    const dashaDay = !anchorOnly && antarLimits.length
      ? dashas.computeFacts({
          ...input,
          windowStartUtc: utcAtJulianDay(start),
          windowEndUtc: utcAtJulianDay(end),
          viewerTimeZone: city.timeZone,
        })
      : null;
    const ordered = [...cuts].sort((a, b) => a - b);
    function segment(a: number, b: number) {
      const at = a <= anchor && anchor < b ? anchor : (a + b) / 2;
      const positions = Object.fromEntries(
        bodies.map((g) => [g, sign(bodyAt(at, g).longitude)]),
      ) as Record<Graha, number>;
      const s = positions.moon,
        n = star(bodyAt(at, 'moon').longitude);
      const house =
        natal.moon === undefined || matrix['chandra-bala'][tier] !== 'show'
          ? null
          : distance(s, natal.moon);
      const id =
        house === null ? null : 'vedic.transits.moon-moon-house-' + house;
      const vedha =
        natal.moon === undefined
          ? null
          : vedhaAt(
              kb,
              'moon',
              Object.fromEntries(
                bodies.map((g) => [g, distance(positions[g], natal.moon!)]),
              ) as Record<Graha, number>,
              false,
            );
      const personal =
        stableStar && matrix['tara-bala'][tier] === 'show'
          ? personalElection(
              n,
              s,
              {
                chartId: 'natal',
                star: natalStar,
                sign: sign(bodyAt(epoch.jdUt, 'moon').longitude),
              },
              ['chandra'],
              election,
            )
          : null;
      const tara = personal?.tara ?? null;
      const taraDirection: Direction | null = personal
        ? tara === 1
          ? 'neutral'
          : personal.taraDirection === 'avoid'
            ? 'caution'
            : personal.taraDirection
        : null;
      const reliefs = house === 8 ? (personal?.reliefs ?? []) : [];
      const stance: Direction | null = id
        ? kb.rules[id].rule.evidence.direction
        : null;
      const chandraDirection =
        reliefs.includes('chandra') || (stance === 'support' && vedha?.blocked)
          ? 'neutral'
          : stance;
      const sav = totals?.[s] ?? null,
        savDirection =
          sav === null
            ? null
            : sav >= policy.factors.sav.minimum
              ? 'support'
              : 'neutral';
      const moonLongitude = bodyAt(at, 'moon').longitude;
      const moonBav =
        rising !== null && totals
          ? transitBindus(
              bindus,
              kakshya,
              'moon',
              defaults.bav,
              { ...natal, lagna: rising },
              moonLongitude,
            )
          : null;
      const bavDirection = !moonBav
        ? null
        : moonBav.bindus === 4
          ? moonBav.contributorBit
            ? 'support'
            : 'neutral'
          : moonBav.bindus > 4
            ? 'support'
            : 'caution';
      const lagnaHouse = rising === null ? null : distance(s, rising);
      const antarLinks: string[] = [];
      let antarFocus: { lord: string; areas: string[] } | null = null;
      if (antarLimits.length) {
        const instant = utcNanoseconds(utcAtJulianDay(at));
        const lords = antarLimits.map(
          (rows) => rows.find(({ start, end }) => start <= instant && instant < end)?.lord,
        );
        const lord = lords[0] as Graha | undefined;
        const stableLord = !!lord && lords.every((l) => l === lord);
        const focus = stableLord ? dashaDay && dashaDay.focus[lord] : null;
        if (stableLord) {
          antarLinks.push(
            ...antarRulership(
              lord,
              signs[s].lord,
              kb.nakshatras[n].lord,
              rise === null ? null : weekdays[weekday],
            ),
          );
        }
        if (lord && focus?.owned.length && antarLinks.length) {
          const keys = Object.keys(areas).filter((key) =>
            areas[key].houses.some((h) => focus.owned.includes(h)),
          );
          if (keys.length) antarFocus = { lord, areas: keys };
        }
      }
      const moonOverNatal =
        tier === 'C' ? null : bodies.filter((g) => natal[g] === s);
      const contactAreas = Object.fromEntries(
        (moonOverNatal ?? []).map((g) => [
          g,
          policy.over_natal_areas[g] ?? (id && kb.rules[id].rule.life_areas[0]),
        ]),
      ) as Record<string, string>;
      const chandrashtama = house === 8;
      const tone = personalDayTone({
        waxing: tithi <= 15,
        chandra: chandraDirection,
        tara: taraDirection,
        janma: tara === 1,
        eighth: chandrashtama,
        relieved: reliefs.includes('chandra'),
        difficultTithi: tithi === 30 || tithiClass === 'Rikta',
        bav: bavDirection,
        linked: antarLinks.length > 0,
        lagnaHouse,
      });
      const ruleIds = [
        ...(id ? [id] : []),
        ...(chandrashtama ? [policy.chandrashtama_copy.rule_id as string] : []),
      ];
      return {
        startUtc: utcAtJulianDay(a),
        endUtc: utcAtJulianDay(b),
        moonSign: s + 1,
        moonStar: n + 1,
        moonBav,
        bavDirection,
        lagnaHouse,
        antarLinks,
        contactAreas,
        chandraHouse: house,
        chandrashtama,
        vedha,
        reliefs,
        chandraDirection,
        tara,
        taraDirection,
        sav,
        savDirection,
        antarFocus,
        moonOverNatal,
        tone,
        ruleIds,
      };
    }
    const segments = ordered
      .slice(0, -1)
      .map((a, i) => segment(a, ordered[i + 1]));
    const selected =
      segments[
        ordered.findIndex((a, i) => a <= anchor && anchor < ordered[i + 1])
      ];
    const facts = {
      convention: {
        ...panchang.convention,
        tier,
        profile: policy.profile,
        anchor: rise === null ? 'local-noon' : 'sunrise',
        anchorUtc: utcAtJulianDay(anchor),
        defaults: {
          toneSplits: 'moon-sign-star-or-kakshya',
          primaryWeight: 2,
          secondaryWeight: 1,
          bavWeight: 1,
          anchorPaksha: tithi <= 15 ? 'shukla' : 'krishna',
          janma: 'Steady',
          tithiClass: '(tithi - 1) modulo five',
        },
      },
      date: localDate,
      vara: rise === null ? null : weekday,
      tithi,
      tithiClass,
      sunriseActivities: dailyActivities(
        kb,
        policy.activities,
        tithiClass,
        selected,
      ),
      dayTone: selected.tone,
      split: segments.some((v) => v.tone !== selected.tone),
      segments,
      sav: selected.sav,
      antarFocus: selected.antarFocus,
      moonOverNatal: selected.moonOverNatal,
      evidence: segments.map((v) => ({
        startUtc: v.startUtc,
        chandra: { tag: 'CLASSICAL', direction: v.chandraDirection },
        tara: { tag: 'CLASSICAL', direction: v.taraDirection },
        moonBav: { tag: 'CLASSICAL', ...v.moonBav, direction: v.bavDirection },
        antar: { tag: 'MODERN', links: v.antarLinks, focus: v.antarFocus },
        lagna: { tag: 'MODERN', house: v.lagnaHouse },
        moonOverNatal: { tag: 'POPULAR', planets: v.moonOverNatal },
        lead: tithi <= 15 ? 'chandra' : 'tara',
        tone: { tag: 'MODERN/POPULAR', value: v.tone },
        ruleIds: v.ruleIds,
      })),
    };
    return {
      facts,
      natalMoon: natal.moon ?? null,
      day: { start, end, weekday },
      rise,
      sunsetUtc: panchang.sunsetUtc,
      selected,
    };
  }
  function timingFacts(
    { day, rise, sunsetUtc }: Pick<ReturnType<typeof toneFacts>, 'day' | 'rise' | 'sunsetUtc'>,
    selectedKind?: (kind: string) => void,
  ) {
    const set =
      sunsetUtc === null ? null : birthEpoch(sunsetUtc, 'UTC', 'known').jdUt;
    return dailyWindows(port, kb, policy, day, rise, set, selectedKind);
  }
  function computeFacts(
    input: VedicTodayInput,
    selectedKind?: (kind: string) => void,
  ) {
    const tone = toneFacts(input);
    const { facts, rise, selected } = tone;
    const timing = timingFacts(tone, selectedKind);
    const start = timing.bestTime && utcNanoseconds(timing.bestTime.startUtc);
    const segment =
      start === null
        ? selected
        : facts.segments.find(
            (s) =>
              utcNanoseconds(s.startUtc) <= start &&
              start < utcNanoseconds(s.endUtc),
          )!;
    const activities = dailyActivities(
      kb,
      policy.activities,
      facts.tithiClass,
      segment,
    );
    const next = localDayBounds(
      facts.convention.anchorUtc,
      input.timingCity.timeZone,
      1,
    );
    const nextTone = anchorTone({ ...input, localDate: next.date }).dayTone;
    const tomorrow =
      nextTone !== facts.dayTone
        ? 'tomorrow-tone'
        : hasFastChange(port, next.start, next.end)
          ? 'tomorrow-change'
          : null;
    return {
      ...facts,
      convention: {
        ...facts.convention,
        defaults: {
          ...facts.convention.defaults,
          supportiveHora: 'natural-benefics',
          choghadiya: 'daytime-amrit-shubh-labh',
          windowBounds: 'within-local-civil-date',
          emptyWindow: null,
        },
      },
      ...timing,
      ...activities,
      tomorrow,
    };
  }
  // The civil-day tone comes from the anchor segment and uses the Antar lord links.
  function anchorTone(input: VedicTodayInput) {
    const { dayTone, tithi, convention: { anchorUtc } } = toneFacts(input, true).facts;
    return { dayTone, tithi, anchorUtc };
  }
  return {
    id: 'vedic-today',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
    toneFacts,
    anchorTone,
    timingFacts,
  };
}
type Today = ReturnType<
  ReturnType<typeof createVedicTodayEngine>['computeFacts']
>;
function buildTodayCopy() {
  return {
    entries: kbJson('public/catalog').entries,
    readings: kbJson('public/vedic').readings,
    rules: kbJson('admin/vedic').rules,
    messages: {
      en: kbJson('public/locales/en').messages,
      kn: kbJson('public/locales/kn').messages,
      hi: kbJson('public/locales/hi').messages,
    },
  };
}
let todayCopy: ReturnType<typeof buildTodayCopy> | undefined;
function loadTodayCopy() {
  return (todayCopy ??= buildTodayCopy());
}
export function projectVedicToday(
  result: Today,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
  { variant = 1 }: { variant?: number } = {},
) {
  const { copy, messages, rules, readings } = dailyCopy(locale, variant);
  return {
    segments: result.segments
      .filter(
        (s) =>
          utcNanoseconds(s.startUtc) <=
            utcNanoseconds(result.convention.anchorUtc) &&
          utcNanoseconds(result.convention.anchorUtc) <
            utcNanoseconds(s.endUtc),
      )
      .map((s) => {
        const text = new Set<string>([copy(s.tone + '-' + variant)]);
        for (const id of s.ruleIds) {
          if (id === 'vedic.transits.chandrashtama-day')
            text.add(
              copy(
                (s.reliefs.includes('chandra')
                  ? 'chandrashtama-relieved'
                  : 'chandrashtama') +
                  '-' +
                  variant,
              ),
            );
          if (approved.has(id)) {
            const value = messages[readings[rules[id]?.public_key]?.user_text];
            if (typeof value === 'string') text.add(value);
          }
        }
        if (approved.has('vedic.transits.over-natal-graha')) {
          const keys = commonData().public_keys;
          const { entries } = loadTodayCopy();
          const grahas = (s.moonOverNatal ?? []).filter((g) => g !== 'moon');
          const names = grahas.map((g) => {
            const key =
              entries[
                keys[
                  'modules/home/composer.yaml#planet-forms/' + g + '/nominative'
                ]
              ]?.label ??
              entries[keys['glossary/entries/' + g + '.yaml']]?.term;
            return key && messages[key];
          });
          const areaLabels = [
            ...new Set(grahas.map((g) => s.contactAreas[g])),
          ].flatMap((area) => {
            const key = entries[keys['life-areas/catalog.yaml#' + area]]?.label;
            return key ? [copy('area-noun-' + area)] : [];
          });
          if (
            grahas.length &&
            areaLabels.length &&
            names.every((v): v is string => !!v)
          )
            text.add(
              copy(
                areaLabels.length === 1
                  ? 'over-natal-graha-named'
                  : 'over-natal-graha-areas',
              )
                .replace('{planet}', localizedList(names, locale))
                .replace('{area}', areaList(areaLabels, locale)),
            );
        }
        return {
          startLocal: localScheduleTime(s.startUtc, result.convention.timeZone),
          user_text: [...text],
        };
      }),
  };
}

export function dailyCopy(locale: 'en' | 'kn' | 'hi', variant: number) {
  if (![1, 2, 3].includes(variant))
    throw new RangeError('Unknown daily copy variant');
  if (!['en', 'kn', 'hi'].includes(locale))
    throw new RangeError('Unsupported locale');
  const {
    entries,
    rules,
    readings,
    messages: locales,
  } = loadTodayCopy();
  const messages = locales[locale];
  const copy = (key: string): string =>
    messages[
      entries[
        commonData().public_keys['modules/home/copy.yaml#messages/' + key]
      ].user_text
    ];
  return { copy, messages, rules, readings };
}

export function projectVedicTodayWindows(
  result: Today,
  locale: 'en' | 'kn' | 'hi',
  _approved: ReadonlySet<string>,
  { variant = 1 }: { variant?: number } = {},
) {
  // Only catalogue messages and UTC ranges are eligible here; rule readings use the separate tone projection.
  const { copy } = dailyCopy(locale, variant);
  const range = ({
    startUtc,
    endUtc,
  }: {
    startUtc: string;
    endUtc: string;
  }) => ({ startUtc, endUtc });
  return {
    bestTime: result.bestTime && range(result.bestTime),
    avoidWindows: result.avoidWindows.map(range),
    good: result.good.map((a) => copy('good-' + a + '-' + variant)),
    easy: result.easy.map((a) => copy('easy-' + a + '-' + variant)),
    tomorrow: result.tomorrow && copy(result.tomorrow),
    noWindow: result.bestTime ? null : copy('no-window'),
  };
}
