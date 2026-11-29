import { readFileSync } from 'node:fs';
import {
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
import { vedhaAt } from './gochara';
import { personalElection, electionPolicy } from './muhurta';
import { computePanchang } from './panchang';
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
  resource,
} from './strength-chart';

export interface VedicTodayInput extends Omit<VedicInput, 'timePrecision'> {
  timePrecision: TimePrecision;
  localDate: string;
  timingCity: Pick<VedicInput, 'latitude' | 'longitude' | 'timeZone'>;
}
type Tone = 'Supportive' | 'Steady' | 'Take care';
type Direction = 'support' | 'neutral' | 'caution';
function bundle(name: string) {
  return JSON.parse(
    readFileSync(
      new URL('../../../kb/dist-json/' + name + '.json', import.meta.url),
      'utf8',
    ),
  );
}
let commonCatalogue: ReturnType<typeof bundle>;
export function commonData() {
  return (commonCatalogue ??= bundle('admin/catalog'));
}
const sign = (lon: number) => Math.floor(lon / 30);
export function createVedicTodayEngine(port: EphemerisPort) {
  const kb = loadCatalogue(),
    common = commonData().resources;
  const policy = common['modules/home/day.yaml'] as DailyTimingPolicy & {
    profile: string;
    factors: { sav: { minimum: number }; tithi: { classes: string[] } };
    tone_resolution: [
      Direction | 'any',
      Direction | 'any',
      Direction | 'any',
      Tone,
    ][];
    chandrashtama_copy: { rule_id: string };
  };
  const tiers =
    common['shared/confidence/birth-time-tiers.yaml'].declared_precision;
  const matrix = common['shared/confidence/output-matrix.yaml'].rows;
  const election = electionPolicy(kb),
    dashas = createVedicDashaWindowEngine(port);
  const signs: { id: string; lord: string }[] = resource(
    kb,
    'signs/catalog',
  ).signs;
  const aspects: Record<string, number[]> = resource(
    kb,
    'aspects/full-graha',
  ).inclusive_distances;
  const areas: Record<string, { houses: number[] }> = resource(
    kb,
    'transits/qualifiers',
  ).areas;
  const star = (lon: number) => Math.floor((lon * 3600) / kb.widths.nakshatra);
  const edges = [
    ...new Set([
      ...Array.from({ length: 12 }, (_, i) => 30 * i),
      ...kb.nakshatras.map((_, i) => (i * kb.widths.nakshatra) / 3600),
    ]),
  ];

  function toneFacts(input: VedicTodayInput) {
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
    const panchang = computePanchang(port, kb, {
      ...city,
      instantUtc: utcAtJulianDay(anchor),
      nodeType: input.nodeType,
    });
    const tithi = panchang.tithi.number,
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
    // Part 28 coarsens uncertain dates. Require the same Antar lord at both
    // birth-window limits before using its ownership or aspects for this instant.
    const antarLimits =
      stableStar && tier !== 'C'
        ? [lo, hi].map((birth) => {
            const progress =
              (bodyAt(birth, 'moon').longitude * 3600) / kb.widths.nakshatra;
            const years = Number(kb.periods.year_days[kb.periods.default_year]);
            return periodsFromSeed(
              kb,
              birth,
              natalStar,
              progress % 1,
              years,
              1,
            ).timeline.flatMap((p) => p.children ?? []);
          })
        : [];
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
      const votes = [chandraDirection, taraDirection, savDirection];
      const tone: Tone =
        tara === 1
          ? 'Steady'
          : policy.tone_resolution.find((row) =>
              votes.every((v, i) => row[i] === 'any' || row[i] === v),
            )![3];
      let antarFocus: { lord: string; areas: string[] } | null = null;
      if (tier !== 'C' && stableStar) {
        const window = dashas.computeFacts({
          ...input,
          windowStartUtc: utcAtJulianDay(at),
          windowEndUtc: utcAtJulianDay(at + 1 / 86400),
          viewerTimeZone: city.timeZone,
        });
        const active = window.periods.filter((p) => p.level === 'antar');
        const lord = active.length === 1 ? (active[0].lord as Graha) : null;
        const instant = utcNanoseconds(utcAtJulianDay(at));
        const stableLord =
          lord &&
          antarLimits.every((rows) =>
            rows.some(
              (p) =>
                p.lord === lord &&
                utcNanoseconds(p.startUtc) <= instant &&
                instant < utcNanoseconds(p.endUtc),
            ),
          );
        const focus = stableLord ? window.focus[lord] : null;
        if (
          lord &&
          focus?.owned.length &&
          (signs[s].lord === lord ||
            aspects[lord].includes(distance(s, positions[lord])))
        ) {
          const keys = Object.keys(areas).filter((key) =>
            areas[key].houses.some((h) => focus.owned.includes(h)),
          );
          if (keys.length) antarFocus = { lord, areas: keys };
        }
      }
      const moonOverNatal =
        tier === 'C' ? null : bodies.filter((g) => natal[g] === s);
      const chandrashtama = house === 8;
      const ruleIds = [
        ...(id ? [id] : []),
        ...(chandrashtama ? [policy.chandrashtama_copy.rule_id as string] : []),
      ];
      return {
        startUtc: utcAtJulianDay(a),
        endUtc: utcAtJulianDay(b),
        moonSign: s + 1,
        moonStar: n + 1,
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
          toneSplits: 'moon-sign-or-nakshatra',
          janma: 'Steady',
          tithiClass: '(tithi - 1) modulo five',
        },
      },
      date: localDate,
      vara: rise === null ? null : weekday,
      tithi,
      tithiClass,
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
        sav: { tag: 'MODERN', direction: v.savDirection },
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
  function computeFacts(input: VedicTodayInput) {
    const { facts, day, rise, sunsetUtc, selected } = toneFacts(input);
    const set =
      sunsetUtc === null ? null : birthEpoch(sunsetUtc, 'UTC', 'known').jdUt;
    const timing = dailyWindows(port, kb, policy, day, rise, set);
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
    const nextTone = toneFacts({ ...input, localDate: next.date }).facts
      .dayTone;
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
  return {
    id: 'vedic-today',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
    toneFacts,
  };
}
type Today = ReturnType<
  ReturnType<typeof createVedicTodayEngine>['computeFacts']
>;
function loadTodayCopy() {
  return {
    entries: bundle('public/catalog').entries,
    readings: bundle('public/vedic').readings,
    rules: loadCatalogue().rules,
    messages: {
      en: bundle('public/locales/en').messages,
      kn: bundle('public/locales/kn').messages,
      hi: bundle('public/locales/hi').messages,
    },
  };
}
let todayCopy: ReturnType<typeof loadTodayCopy> | undefined;
export function projectVedicToday(
  result: Today,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
  { variant = 1 }: { variant?: number } = {},
) {
  const { copy, messages, rules, readings } = dailyCopy(locale, variant);
  return {
    segments: result.segments.map((s) => {
      const text = new Set<string>([copy(s.tone + '-' + variant)]);
      for (const id of s.ruleIds) {
        if (id === 'vedic.transits.chandrashtama-day')
          text.add(
            copy(
              (s.reliefs.includes('chandra')
                ? 'chandrashtama-softened'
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
  } = (todayCopy ??= loadTodayCopy());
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
