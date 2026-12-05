import {
  birthEpoch,
  calendarDate,
  localDayBounds,
  startOfCivilDay,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import {
  createVedicTodayEngine,
  dailyCopy,
  type VedicTodayInput,
} from './vedic-today';
import { createVedicDashaWindowEngine } from './dasha-window';
import { loadCatalogue, type Catalogue } from './catalogue';
import { distance, planets } from './strength-chart';
import { vedhaAt } from './gochara';
import { motion, transitWindows, type Graha } from './transit-windows';
import { firstCrossing } from './lunar-calendar';

const movers = ['sun', 'mercury', 'venus', 'mars'] as const;
type Mover = (typeof movers)[number];
const tones = ['Supportive', 'Steady', 'Take care'] as const;
type Tone = (typeof tones)[number];
type Kind = 'period' | 'movement' | 'continuity';
interface Headline {
  kind: Kind;
  date: string;
  ruleIds: string[];
  body?: Mover;
}
interface Highlight {
  kind:
    | 'maha'
    | 'antar'
    | 'ingress'
    | 'direct-station'
    | 'retrograde-station'
    | 'chandrashtama';
  date: string;
  atUtc: string;
  body?: Mover;
}

export function testimony<G extends Graha>(
  kb: Catalogue,
  port: EphemerisPort,
  at: number,
  natalMoon: number | null,
  selected: readonly G[],
) {
  // Only the seven classical grahas can obstruct in the forward Vedha table.
  const houses = Object.fromEntries(
    planets.map((body) => [
      body,
      natalMoon === null
        ? null
        : distance(
            Math.floor(motion(port, at, body).longitude / 30),
            natalMoon,
          ),
    ]),
  );
  return selected.map((body) => {
    const house: number | null = houses[body];
    const ruleId =
      house === null ? null : 'vedic.transits.' + body + '-moon-house-' + house;
    const vedha =
      house === null
        ? null
        : vedhaAt(kb, body, houses as Record<Graha, number>, false);
    const stance: 'support' | 'caution' | null =
      house === null ? null : vedha ? 'support' : 'caution';
    return {
      body,
      house,
      stance,
      vedha,
      effective: vedha?.blocked ? ('neutral' as const) : stance,
      ruleId,
    };
  });
}

export function transitChanges(
  port: EphemerisPort,
  start: number,
  end: number,
  zone: string,
  bodies: readonly Graha[] = planets,
) {
  const localDate = (instantUtc: string) =>
    calendarDate({ instantUtc, timeZone: zone });
  const events: {
    kind: 'ingress' | 'direct-station' | 'retrograde-station';
    body: Mover;
    date: string;
    atUtc: string;
  }[] = [];
  const cuts = new Set<number>();
  // Include the opening midnight and exclude the closing midnight, even at a sign crossing.
  const lead = start - 1 / 86400;
  for (const body of bodies) {
    const mover = movers.find((g) => g === body);
    const event = (t: number, kind: (typeof events)[number]['kind']) => {
      const atUtc = utcAtJulianDay(t);
      if (mover)
        events.push({ kind, body: mover, date: localDate(atUtc), atUtc });
    };
    for (const w of transitWindows(port, body, lead, end).slice(1)) {
      if (w.start < start) continue;
      cuts.add(w.start);
      if (mover) event(w.start, 'ingress');
    }
    if (mover) {
      const retrograde = (t: number) => motion(port, t, body).speed < 0;
      for (let left = lead; left < end; left += 5) {
        const right = Math.min(left + 5, end);
        const final = retrograde(right);
        if (retrograde(left) !== final) {
          const at = firstCrossing(left, right, (t) => retrograde(t) === final);
          if (start <= at && at < end)
            event(at, final ? 'retrograde-station' : 'direct-station');
        }
      }
    }
  }
  const ordered = events.sort((a, b) => a.atUtc.localeCompare(b.atUtc));
  return { cuts, ordered, lead };
}
export function createVedicWeekEngine(
  port: EphemerisPort,
  daily = createVedicTodayEngine(port),
  dasha = createVedicDashaWindowEngine(port),
) {
  const kb = loadCatalogue();
  function computeFacts(input: VedicTodayInput) {
    const zone = input.timingCity.timeZone,
      utc = startOfCivilDay(input.localDate, zone);
    const offset = -((localDayBounds(utc, zone).weekday + 6) % 7);
    const bounds = Array.from({ length: 7 }, (_, i) =>
      localDayBounds(utc, zone, offset + i),
    );
    const start = bounds[0].start,
      end = bounds[6].end;
    const week = {
      startDate: bounds[0].date,
      endDate: bounds[6].date,
      timeZone: zone,
    };
    const rows = bounds.map((d) =>
      daily.toneFacts({ ...input, localDate: d.date }),
    );
    const { natalMoon } = rows[0];
    const days = rows.map(
      ({
        facts: {
          date,
          dayTone,
          split,
          segments,
          convention,
          sunriseActivities,
        },
      }) => ({
        anchorUtc: convention.anchorUtc,
        sunriseActivities,
        date,
        dayTone,
        split,
        segments,
      }),
    );
    const tier = rows[0].facts.convention.tier;
    const strip = rows.map(({ facts }) =>
      testimony(
        kb,
        port,
        birthEpoch(facts.convention.anchorUtc, 'UTC', 'known').jdUt,
        natalMoon,
        movers,
      ),
    );
    const localDate = (instantUtc: string) =>
      calendarDate({ instantUtc, timeZone: zone });
    const { cuts, ordered, lead } = transitChanges(port, start, end, zone);
    const fastMovers = movers.map((body, i) => ({
      body,
      days: days.map((d, j) => ({ date: d.date, ...strip[j][i] })),
      events: ordered.filter((e) => e.body === body),
    }));
    const period = dasha.computeFacts({
      ...input,
      windowStartUtc: utcAtJulianDay(start),
      windowEndUtc: utcAtJulianDay(end),
      viewerTimeZone: zone,
    });
    const boundaries = period.boundaries.flatMap((b) => {
      if (b.level === 'pratyantar' || typeof b.atUtc !== 'string') return [];
      const p = period.periods.find(
        (p) =>
          p.level === b.level && p.startUtc === b.atUtc && p.lord === b.toLord,
      )!;
      const slug =
        b.level === 'maha'
          ? p.lord + '-maha'
          : p.maha + '-' + p.lord + '-antar';
      return [
        {
          kind: b.level,
          date: localDate(b.atUtc),
          atUtc: b.atUtc,
          ruleId: 'vedic.dashas-vimshottari.' + slug,
        },
      ];
    });
    const first = boundaries[0];
    let headline: Headline = {
      kind: 'continuity',
      date: week.startDate,
      ruleIds: [],
    };
    if (first)
      headline = { kind: 'period', date: first.date, ruleIds: [first.ruleId] };
    else if (natalMoon !== null) {
      const edges = [...cuts].sort((a, b) => a - b);
      let before = testimony(
        kb,
        port,
        edges[0] === start ? start - 1e-9 : start,
        natalMoon,
        movers,
      );
      for (const [i, at] of edges.entries()) {
        const after = testimony(
          kb,
          port,
          (at + (edges[i + 1] ?? end)) / 2,
          natalMoon,
          movers,
        );
        const change = after.find(
          (r, i) => r.effective !== before[i].effective,
        );
        if (change) {
          headline = {
            kind: 'movement',
            date: localDate(utcAtJulianDay(at)),
            body: change.body,
            ruleIds: [change.ruleId!],
          };
          break;
        }
        before = after;
      }
    }
    const chandra = rows.flatMap(({ selected, facts: d }) => {
      const hit = selected.chandrashtama && selected;
      return hit
        ? [
            {
              kind: 'chandrashtama' as const,
              date: d.date,
              atUtc: hit.startUtc,
            },
          ]
        : [];
    })[0];
    const highlights: Highlight[] = [
      ...boundaries,
      ...ordered,
      ...(chandra ? [chandra] : []),
    ];
    highlights.sort((a, b) => a.date.localeCompare(b.date));
    const antars = period.periods.filter((p) => p.level === 'antar');
    // A month-resolution transition cannot establish which lord led at Monday's opening.
    const openingAntar =
      tier === 'A' || antars.length === 1 ? antars[0] : undefined;
    const area =
      tier === 'C' || !openingAntar
        ? null
        : (period.focus[openingAntar.lord]?.areas[0] ?? null);
    const gentle =
      rows.find(
        ({ selected, facts }) =>
          selected.chandrashtama &&
          selected.tone === 'Take care' &&
          (selected.taraDirection === 'caution' ||
            facts.tithi === 30 ||
            facts.tithiClass === 'Rikta'),
      )?.facts.date ??
      rows.find(
        ({ facts }) =>
          facts.dayTone === 'Take care' &&
          (facts.tithi === 30 || facts.tithiClass === 'Rikta'),
      )?.facts.date ??
      null;
    const balance = days.reduce(
      (n, d) =>
        n +
        (d.dayTone === 'Supportive' ? 1 : d.dayTone === 'Take care' ? -1 : 0),
      0,
    );
    const tone: Tone =
      balance > 0 ? 'Supportive' : balance < 0 ? 'Take care' : 'Steady';
    const ranked = rows
      .filter(
        ({ selected, facts }) =>
          !selected.chandrashtama &&
          facts.date !== gentle &&
          facts.dayTone !== 'Take care',
      )
      .map(({ facts }) => ({ date: facts.date, area, tone: facts.dayTone }))
      .sort(
        (a, b) =>
          tones.indexOf(a.tone) - tones.indexOf(b.tone) ||
          a.date.localeCompare(b.date),
      );
    return {
      convention: {
        profile: rows[0].facts.convention.profile,
        ayanamsaId: rows[0].facts.convention.ayanamsaId,
        ephemerisFlag: rows[0].facts.convention.ephemerisFlag,
        nodeType: rows[0].facts.convention.nodeType,
        tier,
        reference: 'moon',
        tag: 'MODERN/POPULAR',
        defaults: {
          weekStart: 'monday',
          strip: 'headline-tone-with-split-marker',
          bestDays: 'antar-area-tone-then-earliest',
          highlightLimit: 5,
        },
      },
      week,
      days,
      fastMovers,
      headline,
      highlights: highlights.slice(0, 5),
      bestDays: ranked.slice(0, 2),
      tone,
      goGentlyDay: gentle,
      addBirthTime: tier === 'C',
    };
  }
  return {
    id: 'vedic-week',
    namespace: 'vedic',
    featureFlag: 'engine.vedic',
    computeFacts,
  };
}

type Week = ReturnType<
  ReturnType<typeof createVedicWeekEngine>['computeFacts']
>;
export function projectVedicWeek(
  result: Week,
  locale: 'en' | 'kn' | 'hi',
  approved: ReadonlySet<string>,
  { variant = 1 }: { variant?: number } = {},
) {
  const { copy, messages, rules, readings } = dailyCopy(locale, variant);
  const labels =
    loadCatalogue().resources['vedic/matching/summary.yaml'].tone_labels;
  const label = (tone: Tone): string => labels[tone][locale];
  const approvedText = (ids: string[]): string[] => [
    ...new Set(
      ids
        .filter((id) => approved.has(id))
        .map((id) => messages[readings[rules[id]?.public_key]?.user_text])
        .filter((s): s is string => typeof s === 'string'),
    ),
  ];
  return {
    week: result.week,
    tone: label(result.tone),
    headline: {
      date: result.headline.date,
      user_text: [
        copy('week-' + result.headline.kind),
        ...approvedText(result.headline.ruleIds),
      ],
    },
    days: result.days.map((d) => ({
      date: d.date,
      tone: label(d.dayTone),
      split: d.split,
      user_text: [
        copy(d.dayTone + '-' + variant),
        ...approvedText(
          d.segments.find(
            (s) => s.startUtc <= d.anchorUtc && d.anchorUtc < s.endUtc,
          )?.ruleIds ?? [],
        ),
      ],
    })),
    bestDays: result.bestDays.map((d) => d.date),
    goGentlyDay: result.goGentlyDay,
    addBirthTime: result.addBirthTime,
  };
}
