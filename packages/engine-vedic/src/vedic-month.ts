import {
  birthEpoch,
  calendarDate,
  calendarWindow,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import { loadCatalogue, type Catalogue } from './catalogue';
import { commonData, dailyCopy, type VedicTodayInput } from './vedic-today';
import { testimony, transitChanges } from './vedic-week';
import { computeGochara } from './gochara';
import { birthWindow } from './dasha-common';
import {
  createVedicDashaWindowEngine,
  type DashaWindowResult,
} from './dasha-window';
import {
  defaults,
  distance,
  planets,
  resource,
  compoundFriendship,
} from './strength-chart';
import { rawContributors } from './ashtakavarga';
import { motion, transitWindows } from './transit-windows';

const fast = ['sun', 'mars', 'mercury', 'venus'] as const;
type Fast = (typeof fast)[number];
type Stance = 'support' | 'neutral' | 'caution';
interface Span {
  start: number;
  end: number;
  house: number | null;
  effective: Stance | null;
}

export function dominantStay(spans: Span[], duration: number) {
  const houses = new Map<number, number>();
  for (const s of spans)
    if (s.house !== null)
      houses.set(s.house, (houses.get(s.house) ?? 0) + (s.end - s.start));
  const majority = [...houses].find(([, stay]) => stay > duration / 2);
  if (!majority) return { house: null, stance: 'neutral' as Stance };
  const [house, stay] = majority;
  const votes = { support: 0, neutral: 0, caution: 0 };
  for (const s of spans)
    if (s.house === house && s.effective !== null)
      votes[s.effective] += s.end - s.start;
  const stance =
    (['support', 'caution'] as const).find((v) => votes[v] > stay / 2) ??
    'neutral';
  return { house, stance };
}
function monthTone(v: Record<Fast, Stance | null>) {
  if (v.sun === 'support' && fast.filter((g) => v[g] === 'support').length >= 3)
    return 'Supportive';
  if (v.sun === 'caution' && fast.filter((g) => v[g] === 'caution').length >= 3)
    return 'Take care';
  return 'Steady';
}

export function stableNatalSigns(
  port: EphemerisPort,
  input: Omit<VedicTodayInput, 'localDate' | 'timingCity'>,
  tier: string,
) {
  const {
    bounds: [lo, hi],
    epoch,
  } = birthWindow(input);
  const stable: Record<string, number> = {};
  for (const body of planets) {
    const windows = transitWindows(port, body, lo, hi);
    if (
      windows.length === 1 &&
      Math.floor(motion(port, hi, body).longitude / 30) === windows[0].cell
    )
      stable[body] = windows[0].cell;
  }
  const asc = (t: number) =>
    Math.floor(
      port.ascendant(t, input.latitude, input.longitude, 'lahiri') / 30,
    );
  if (tier !== 'C') {
    const rising = asc(epoch.jdUt);
    const samples = [lo, hi];
    for (let t = lo + 1 / 1440; t < hi; t += 1 / 1440) samples.push(t);
    if (samples.every((t) => asc(t) === rising)) stable.lagna = rising;
  }
  return stable;
}

function natalEvidence(
  port: EphemerisPort,
  kb: Catalogue,
  input: VedicTodayInput,
  tier: string,
) {
  const signs = resource(kb, 'signs/catalog').signs as {
    id: string;
    lord: string;
  }[];
  const stable = stableNatalSigns(port, input, tier);
  const saturn = signs[stable.saturn],
    dignity = resource(kb, 'dignity/sign-dignities').grahas.saturn;
  function condition() {
    if (!saturn) return null;
    if (saturn.lord === 'saturn' || saturn.id === dignity.exaltation)
      return 'supportive';
    if (saturn.id === dignity.debilitation) return 'demanding';
    if (stable[saturn.lord] === undefined) return null;
    const relation = compoundFriendship(kb, stable, 'saturn', saturn.lord);
    return relation === 'sama'
      ? 'neutral'
      : ['mitra', 'adhi-mitra'].includes(relation)
        ? 'supportive'
        : 'demanding';
  }
  const table = resource(kb, 'strength/ashtakavarga/bindu');
  const cells = resource(kb, 'lordships/functional').cells[
    signs[stable.lagna]?.id
  ];
  function support(sign: number) {
    if (!table.contributors.every((g: string) => stable[g] !== undefined))
      return { sav: null, bav: null };
    const raw = planets.map(
      (g) => rawContributors(table, g, defaults.bav, stable, sign).length,
    );
    return {
      sav: raw.reduce((a, b) => a + b, 0),
      bav: raw[planets.indexOf('saturn')],
    };
  }
  return {
    natalMoon: stable.moon ?? null,
    cells,
    condition: condition(),
    support,
  };
}

function phaseBackground(
  input: ReturnType<typeof natalEvidence>,
  gochara: ReturnType<typeof computeGochara>,
  period: DashaWindowResult,
  start: number,
  end: number,
) {
  const slow = (body: 'jupiter' | 'saturn') =>
    gochara.admin.rows.find((r) => r.body === body)!.windows;
  const jupiter = slow('jupiter'),
    saturn = slow('saturn');
  const antars = period.periods.filter((p) => p.level === 'antar');
  const jd = (s: string) => birthEpoch(s, 'UTC', 'known').jdUt;
  const nuance =
    commonData().resources['modules/home/month.yaml'].saturn_natal_nuance;
  const dates = new Set([start, end]);
  for (const w of [...jupiter, ...saturn]) dates.add(jd(w.startUtc));
  for (const p of antars) {
    if (typeof p.startUtc === 'string') dates.add(jd(p.startUtc));
    if (typeof p.endUtc === 'string') dates.add(jd(p.endUtc));
  }
  const edges = [...dates].sort((a, b) => a - b);
  return edges.slice(0, -1).map((a, i) => {
    const b = edges[i + 1],
      mid = (a + b) / 2;
    const occupies = (w: { startUtc: string; endUtc: string }) =>
      jd(w.startUtc) <= mid && mid < jd(w.endUtc);
    const sw = saturn.find(occupies)!,
      jw = jupiter.find(occupies)!;
    const h = sw.moonHouse;
    const phase =
      h === null
        ? null
        : ((
            {
              12: 'rising',
              1: 'middle',
              2: 'closing',
              4: 'ardhashtama',
              8: 'ashtama',
              7: 'kantaka',
              10: 'kantaka',
            } as Record<number, string>
          )[h] ?? null);
    const sade = h === 12 || h === 1 || h === 2;
    const { sav, bav } = input.support(sw.sign - 1);
    const lagnaSupport =
      !!input.cells &&
      (input.cells.saturn.yogakaraka ||
        input.cells.saturn.houses_ruled.includes(1));
    const support =
      sade && ((sav ?? 0) >= 28 || (bav ?? 0) >= 4 || lagnaSupport);
    const antar =
      antars.find(
        (p) =>
          typeof p.startUtc === 'string' &&
          typeof p.endUtc === 'string' &&
          occupies({ startUtc: p.startUtc, endUtc: p.endUtc }),
      ) ??
      (period.tier !== 'A' &&
      antars.length === 1 &&
      antars[0].startUtc &&
      antars[0].endUtc
        ? antars[0]
        : null);
    const focus = antar && period.focus[antar.lord];
    const cell = antar && input.cells?.[antar.lord];
    const timing =
      sade &&
      !!cell &&
      focus?.frame === 'lagna' &&
      focus.owned.some((h) => (cell.houses_ruled as number[]).includes(h)) &&
      ['Benefic', 'Yogakaraka'].includes(cell.polarity);
    const ruleIds: string[] = [];
    if (
      sade &&
      (input.condition === 'supportive' || input.condition === 'demanding')
    )
      ruleIds.push(nuance[input.condition]);
    if (phase === 'ardhashtama' || phase === 'ashtama')
      ruleIds.push('vedic.transits.' + phase + '-shani');
    if (phase === 'kantaka')
      ruleIds.push('vedic.transits.saturn-moon-house-' + h);
    return {
      startUtc: utcAtJulianDay(a),
      endUtc: utcAtJulianDay(b),
      jupiterHouse: jw.moonHouse,
      saturnHouse: h,
      phase,
      tag:
        phase === null
          ? null
          : phase === 'kantaka'
            ? 'MODERN/POPULAR'
            : 'CLASSICAL',
      sade,
      sav,
      bav,
      savTag: 'MODERN',
      support,
      timing: Boolean(timing),
      ruleIds,
    };
  });
}

export function solarIngressDates(
  port: EphemerisPort,
  startUtc: string,
  endUtc: string,
  timeZone: string,
) {
  const start = birthEpoch(startUtc, timeZone, 'known').jdUt;
  const end = birthEpoch(endUtc, timeZone, 'known').jdUt;
  return transitChanges(port, start, end, timeZone, ['sun']).ordered
    .filter(event => event.kind === 'ingress')
    .map(event => event.date);
}

export function createVedicMonthEngine(
  port: EphemerisPort,
  dashas = createVedicDashaWindowEngine(port),
) {
  const kb = loadCatalogue();
  function computeFacts(input: VedicTodayInput) {
    const zone = input.timingCity.timeZone;
    const month = {
      ...calendarWindow(input.localDate, 'month', zone),
      timeZone: zone,
    };
    const start = birthEpoch(month.startUtc, zone, 'known').jdUt,
      end = birthEpoch(month.endUtc, zone, 'known').jdUt;
    const period = dashas.computeFacts({
      ...input,
      windowStartUtc: month.startUtc,
      windowEndUtc: month.endUtc,
      viewerTimeZone: zone,
    });
    const natal = natalEvidence(port, kb, input, period.tier);
    const { cuts, ordered } = transitChanges(port, start, end, zone);
    const edges = [...new Set([start, ...cuts, end])].sort((a, b) => a - b);
    const spans = edges.slice(0, -1).map((a, i) => ({
      start: a,
      end: edges[i + 1],
      rows: testimony(kb, port, (a + edges[i + 1]) / 2, natal.natalMoon, [
        ...fast,
        'jupiter',
        'saturn',
      ]),
    }));
    const houses = fast.map((body) => {
      const intervals = spans.map((s) => {
        const { house, effective } = s.rows.find((r) => r.body === body)!;
        return { start: s.start, end: s.end, house, effective };
      });
      const result = dominantStay(intervals, end - start);
      return {
        body,
        ...result,
        intervals: intervals.map(({ start, end, ...v }) => ({
          ...v,
          startUtc: utcAtJulianDay(start),
          endUtc: utcAtJulianDay(end),
        })),
      };
    });
    const stance = Object.fromEntries(
      houses.map((r) => [r.body, r.stance]),
    ) as Record<Fast, Stance>;
    const slowTestimony = spans.map(({ start, end, rows }) => ({
      start,
      end,
      votes: rows.filter((r) => r.body === 'jupiter' || r.body === 'saturn'),
    }));
    const score = slowTestimony.reduce(
      (sum, s) =>
        sum +
        (s.end - s.start) *
          s.votes.reduce(
            (n, v) =>
              n +
              (v.effective === 'support'
                ? 1
                : v.effective === 'caution'
                  ? -1
                  : 0),
            0,
          ),
      0,
    );
    // One obstructed favourable placement is neutral. Require a majority of
    // joint adverse testimony before making the whole month Take care.
    const tone =
      score > 1e-7
        ? 'Supportive'
        : score < -(end - start) - 1e-7
          ? 'Take care'
          : 'Steady';
    const edgeTone = (s: (typeof spans)[number]) =>
      monthTone(
        Object.fromEntries(s.rows.map((r) => [r.body, r.effective])) as Record<
          Fast,
          Stance | null
        >,
      );
    const opening = edgeTone(spans[0]),
      closing = edgeTone(spans[spans.length - 1]);
    const qualifier =
      opening === 'Supportive' && closing !== 'Supportive'
        ? 'sustain'
        : opening !== 'Supportive' && closing === 'Supportive'
          ? 'improve'
          : null;
    const motions = ordered.map((e) => ({
      ...e,
      kind:
        e.kind === 'ingress' && e.body === 'sun'
          ? ('sankranti' as const)
          : e.kind,
    }));
    const sankranti = motions
      .filter((e) => e.kind === 'sankranti')
      .map((e) => {
        const t = birthEpoch(e.atUtc, 'UTC', 'known').jdUt;
        return {
          ...e,
          house:
            natal.natalMoon === null
              ? null
              : distance(
                  Math.floor(motion(port, t, 'sun').longitude / 30),
                  natal.natalMoon,
                ),
        };
      });
    const boundaries = period.boundaries.flatMap((b) =>
      b.level === 'antar' && typeof b.atUtc === 'string'
        ? [
            {
              kind: 'antar' as const,
              body: b.toLord,
              date: calendarDate({ instantUtc: b.atUtc, timeZone: zone }),
              atUtc: b.atUtc,
            },
          ]
        : [],
    );
    const order = [
      'sankranti',
      'ingress',
      'direct-station',
      'retrograde-station',
      'antar',
    ];
    const events = [...motions, ...boundaries].sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        order.indexOf(a.kind) - order.indexOf(b.kind) ||
        a.body.localeCompare(b.body),
    );
    const distinct = new Map(
      events.map((e) => [[e.date, e.kind, e.body].join('/'), e]),
    );
    const gochara = computeGochara(port, kb, {
      ...input,
      startUtc: month.startUtc,
      endUtc: month.endUtc,
    });
    const background = phaseBackground(natal, gochara, period, start, end);
    const theme = period.periods.filter(
      (p) => p.level === 'antar' || p.level === 'pratyantar',
    );
    return {
      convention: {
        tier: period.tier,
        profile: commonData().resources['modules/home/month.yaml']
          .profile as string,
        ayanamsaId: 'lahiri',
        ephemerisFlag: port.longitude(start, 'sun', 'lahiri').flag,
        reference: 'moon',
        toneTag: 'CLASSICAL',
        toneAggregation: 'duration-weighted-jupiter-saturn',
        defaults: {
          month: 'local-calendar',
          ardhashtama: 'CLASSICAL',
          kantaka: 'MODERN/POPULAR',
          pratyantar: 'tier-A-only',
          functionalBenefic: 'part-28-lagna-houses',
          qualifier: 'opening-and-closing-fast-testimony',
        },
      },
      month,
      houses,
      stance,
      slowTestimony,
      tone,
      sankranti,
      background,
      comingUp: [...distinct.values()].slice(0, 3),
      theme,
      qualifier,
      addBirthTime: period.tier === 'C',
    };
  }
  return {
    id: 'vedic-month',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
  };
}

type Month = ReturnType<
  ReturnType<typeof createVedicMonthEngine>['computeFacts']
>;
export function projectVedicMonth(
  result: Month,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
  { variant = 1 }: { variant?: number } = {},
) {
  const { copy, messages, rules, readings } = dailyCopy(locale, variant);
  const approvedText = (ids: string[]) =>
    ids
      .filter((id) => approved.has(id))
      .flatMap((id) => {
        const text = messages[readings[rules[id]?.public_key]?.user_text];
        return typeof text === 'string' ? [text] : [];
      });
  const ids = result.houses.flatMap((r) =>
    r.house !== null && r.stance !== 'neutral'
      ? ['vedic.transits.' + r.body + '-moon-house-' + r.house]
      : [],
  );
  return {
    month: result.month,
    user_text: [
      copy('month-' + result.tone),
      ...(result.qualifier ? [copy(result.qualifier)] : []),
      ...approvedText(ids),
    ],
    background: result.background.flatMap((b) => {
      const text = [
        ...(b.sade ? [copy('phase-' + variant)] : []),
        ...(b.support ? [copy('phase-support')] : []),
        ...(b.timing ? [copy('phase-timing')] : []),
        ...approvedText(b.ruleIds),
      ];
      return text.length
        ? [{ startUtc: b.startUtc, endUtc: b.endUtc, user_text: text }]
        : [];
    }),
    theme: result.theme.flatMap((p) => {
      const id =
        'vedic.dashas-vimshottari.' +
        (p.level === 'antar'
          ? p.maha + '-' + p.lord + '-antar'
          : 'pratyantar-' + p.lord);
      const text = approvedText([id]);
      return text.length
        ? [{ startUtc: p.startUtc, endUtc: p.endUtc, user_text: text }]
        : [];
    }),
    addBirthTime: result.addBirthTime,
  };
}
