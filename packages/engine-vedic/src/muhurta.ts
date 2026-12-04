import {
  inclusiveCivilDay,
  localDayBounds,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { birthWindow, type BirthDashaInput } from './dasha-common';
import {
  arc,
  bodies,
  distance,
  mod,
  resource,
  naturalBenefics,
  defaults,
} from './strength-chart';
import { motion, type Graha } from './transit-windows';
import { vargaSign } from './vargas';
import {
  combustion,
  contains,
  julian,
  partition,
  type ElectionPlace,
} from './muhurta-partition';

type Toggle =
  | 'kharmas'
  | 'asta'
  | 'adhika'
  | 'chaturmas'
  | 'holashtak'
  | 'panchaka';
export interface MuhurtaInput extends ElectionPlace {
  activity: string;
  startUtc: string;
  endUtc: string;
  participants: readonly (BirthDashaInput & { chartId: string })[];
  region?: Partial<Record<Toggle, boolean>>;
  useAbhijit?: boolean;
  direction?: 'north' | 'south' | 'east' | 'west';
  /** Optional adjudicated marriage Vedha intervals. Uncovered time is unresolved. */
  starVedha?: readonly {
    startUtc: string;
    endUtc: string;
    obstructed: boolean;
  }[];
}
type Direction = 'support' | 'avoid' | 'neutral';
interface Participant {
  chartId: string;
  star: number;
  sign: number;
  birthDate: string;
}
interface Profile {
  activity: string;
  required_people: number;
  reliefs: string[];
  combustion: ('venus' | 'jupiter')[];
  factors: Record<
    string,
    { support: (string | number)[]; avoid: (string | number)[] }
  >;
  quarter_cautions: Record<string, number[]>;
  panchaka_avoid: number[];
  lagna_and_calendar: { hard: { fact: string }[]; calendar_switches: Toggle[] };
}
export function resolveElection(channels: Record<string, Direction[]>) {
  const independent = Object.entries(channels).filter(
    ([name, values]) => name !== 'panchaka' && values.length,
  );
  if (independent.length < 3) return null;
  const dirs = new Set(
    Object.values(channels)
      .flat()
      .filter((v) => v !== 'neutral'),
  );
  if (dirs.size !== 1) return 'Steady';
  return dirs.has('support') ? 'Supportive' : 'Take care';
}
export function taraBala(star: number, birthStar: number, policy: ReturnType<typeof electionPolicy>) {
  const tara = 1 + (mod(star - birthStar, 27) % 9);
  const supportive = policy.tara.support.includes(tara);
  const direction = tara === 1 ? 'neutral' : supportive ? 'support' : 'caution';
  return { tara, supportive, direction } as const;
}

export function personalElection(
  star: number,
  sign: number,
  natal: Pick<Participant, 'chartId' | 'star' | 'sign'>,
  reliefs: string[],
  policy: ReturnType<typeof electionPolicy>,
) {
  const { tara, supportive } = taraBala(star, natal.star, policy);
  const chandra = distance(sign, natal.sign);
  const applied: string[] = [];
  let taraDirection: Direction = supportive ? 'support' : 'avoid';
  let chandraDirection: Direction = policy.chandra.support.includes(chandra)
    ? 'support'
    : policy.chandra.avoid.includes(chandra)
      ? 'avoid'
      : 'neutral';
  if (reliefs.includes('janma-star') && natal.star === star) {
    taraDirection = 'neutral';
    applied.push('janma-star');
  }
  if (
    reliefs.includes('chandra') &&
    chandra === 8 &&
    supportive
  ) {
    chandraDirection = 'neutral';
    applied.push('chandra');
  }
  return {
    chartId: natal.chartId,
    tara,
    chandra,
    taraDirection,
    chandraDirection,
    reliefs: applied,
  };
}
export function electionPolicy(kb: Catalogue) {
  return resource(kb, 'muhurta/ranking-policy') as {
    tara: { support: number[] };
    chandra: { support: number[]; avoid: number[] };
    panchaka: { clear: number[] };
    ranking: string[];
  };
}

export function computeMuhurta(
  port: EphemerisPort,
  kb: Catalogue,
  input: MuhurtaInput,
) {
  const start = julian(input.startUtc),
    end = julian(input.endUtc);
  if (!(start < end) || !input.city.trim())
    throw new RangeError('Expected a city and increasing UTC range');
  const selection = resource(kb, 'muhurta/selection');
  const activity = Object.hasOwn(selection.aliases, input.activity)
    ? (selection.aliases[input.activity] as string)
    : input.activity;
  if (!Object.hasOwn(selection.activity_profiles, activity))
    throw new RangeError('Missing election activity profile');
  const profile: Profile =
    kb.rules[selection.activity_profiles[activity]].rule.activity_profile;
  const policy = electionPolicy(kb);
  const regions = resource(kb, 'muhurta/region-policy');
  for (const [key, value] of Object.entries(input.region ?? {}))
    if (!Object.hasOwn(regions.toggles, key) || typeof value !== 'boolean')
      throw new RangeError('Invalid regional switch');
  const toggles = Object.fromEntries(
    (Object.keys(regions.toggles) as Toggle[]).map((k) => [
      k,
      input.region?.[k] ?? regions.toggles[k].default,
    ]),
  ) as Record<Toggle, boolean>;
  const enabled = (k: Toggle) =>
    toggles[k] && profile.lagna_and_calendar.calendar_switches.includes(k);
  const convention = {
    profile: regions.profile as string,
    activityProfile: selection.activity_profiles[activity] as string,
    region: toggles,
    ayanamsa: 'lahiri',
    nodeType: 'mean',
    sunriseMethod: 'apparent-upper-limb-with-refraction',
    useAbhijit: input.useAbhijit ?? false,
  };
  const participants: Participant[] = [];
  const missing: string[] = [];
  if (
    input.participants.length !== profile.required_people ||
    new Set(input.participants.map((p) => p.chartId)).size !==
      profile.required_people
  )
    missing.push('required-distinct-charts');
  for (const p of input.participants) {
    const { bounds, epoch } = birthWindow(p);
    const at = (t: number) => port.longitude(t, 'moon', 'lahiri').longitude;
    const lon = at(epoch.jdUt),
      star = Math.floor((lon * 3) / 40),
      sign = Math.floor(lon / 30);
    if (
      !p.chartId.trim() ||
      !bounds.every((t) => {
        const l = at(t);
        return Math.floor(l / 30) === sign && Math.floor((l * 3) / 40) === star;
      })
    )
      missing.push('unstable-natal-moon');
    else
      participants.push({
        chartId: p.chartId,
        star,
        sign,
        birthDate: localDayBounds(p.birthInstantUtc, p.timeZone).date,
      });
  }
  const base = {
    activity,
    city: input.city,
    timeZone: input.timeZone,
    convention,
  };
  const limited = (reason: string[]) => ({
    ...base,
    startUtc: input.startUtc,
    endUtc: input.endUtc,
    status: 'limited' as const,
    tone: null,
    reasons: reason,
  });
  if (missing.length)
    return { admin: { windows: [limited(missing)], ranked: [] } };
  const vedha = (input.starVedha ?? []).map((v) => ({
    start: julian(v.startUtc),
    end: julian(v.endUtc),
    blocked: v.obstructed,
  }));
  if (vedha.some((v) => !(v.start < v.end) || typeof v.blocked !== 'boolean'))
    throw new RangeError('Invalid Vedha interval');
  const combustionBodies = enabled('asta') ? profile.combustion : [];
  const grid = partition(
    port,
    kb,
    input,
    start,
    end,
    combustionBodies,
    convention.useAbhijit,
    vedha.flatMap((v) => [v.start, v.end]),
  );
  const names = kb.nakshatras.map((n) => n.id.split('.').pop()!);
  const signs = resource(kb, 'signs/catalog').signs as { id: string }[];
  const orbs = resource(kb, 'states/combustion-orbs').orbs;
  const gandanta = resource(kb, 'vargas/advanced').gandanta;
  const aux = resource(kb, 'muhurta/activity-factors'),
    yogas = resource(kb, 'panchang/election-yogas');

  const d9 = kb.methods.find((m) => m.chart === 'D9')!;
  function evaluate(a: number, b: number) {
    const t = (a + b) / 2,
      day = grid.days.find((d) => contains(d, t))!;
    const blocked: string[] = [],
      unknown: string[] = [];
    const active = new Set(
      grid.spans.filter((s) => contains(s, t)).map((s) => s.kind),
    );
    if (!day.complete) unknown.push('solar-day');
    if (
      typeof day.rise === 'number' &&
      typeof day.set === 'number' &&
      !(day.rise <= t && t < day.set)
    )
      blocked.push('outside-daylight');
    if (active.has('rahu-kalam')) blocked.push('rahu-kalam');
    const pos = Object.fromEntries(
      bodies.map((g) => [g, motion(port, t, g)]),
    ) as Record<Graha, ReturnType<typeof motion>>;
    const moon = pos.moon.longitude,
      sun = pos.sun.longitude,
      asc = grid.asc(t);
    const star = Math.floor((moon * 3) / 40),
      name = names[star],
      quarter = (Math.floor((moon * 3) / 10) % 4) + 1,
      sign = Math.floor(moon / 30),
      lagna = Math.floor(asc / 30);
    const half = Math.floor(mod(moon - sun) / 6),
      tithi = kb.tables.tithi[Math.floor(half / 2)].number;
    const karana =
      kb.tables.karana.fixed[half] ?? kb.tables.karana.movable[(half - 1) % 7];
    const values = {
      vara: day.weekdayName,
      tithi,
      karana,
      yoga: kb.tables.yoga[Math.floor((mod(moon + sun) * 3) / 40)],
      nakshatra: name,
      lagna: signs[lagna].id,
    };
    if (karana === 'vishti') blocked.push('vishti');
    for (const g of combustionBodies) {
      const status = combustion(
        arc(sun, pos[g].longitude),
        pos[g].speed,
        orbs.direct[g],
        orbs.retrograde[g],
      );
      if (status === null) unknown.push(g + '-motion');
      else if (status) blocked.push(g + '-combust');
    }
    if (
      [moon, asc].some((v) =>
        (gandanta.joints_deg as number[]).some(
          (j) => arc(v, j) < gandanta.halfwidth_deg,
        ),
      )
    )
      unknown.push('gandanta');
    const directions: Record<string, Direction> = {};
    for (const [k, v] of Object.entries(values)) {
      const pref = profile.factors[k];
      directions[k] = pref.support.includes(v)
        ? 'support'
        : pref.avoid.includes(v)
          ? 'avoid'
          : 'neutral';
    }
    if (profile.quarter_cautions[name]?.includes(quarter))
      directions.nakshatra = 'avoid';
    const overlay =
      convention.useAbhijit &&
      moon * 3600 >= aux.abhijit_span.start_arcseconds_inclusive &&
      moon * 3600 < aux.abhijit_span.end_arcseconds_exclusive;
    if (overlay && aux.activity_preferences[activity])
      directions.nakshatra = aux.activity_preferences[activity].includes(
        aux.additional_muhurta_stars.abhijit,
      )
        ? 'support'
        : 'neutral';
    const reliefs: string[] = [];
    if (
      profile.reliefs.includes('entry-navamsa') &&
      lagna % 3 === 0 &&
      directions.lagna === 'avoid' &&
      vargaSign(d9, asc) === 2
    ) {
      directions.lagna = 'neutral';
      reliefs.push('entry-navamsa');
    }
    if (
      profile.reliefs.includes('naming-tuesday') &&
      day.weekday === 2 &&
      [10, 12, 16].includes(
        inclusiveCivilDay(participants[0].birthDate, day.date),
      )
    ) {
      directions.vara = 'neutral';
      reliefs.push('naming-tuesday');
    }
    const people = participants.map((p) =>
      personalElection(star, sign, p, profile.reliefs, policy),
    );
    const remainder = (tithi + day.weekday + 1 + star + 1 + lagna + 1) % 9;
    const panchaka: Direction = profile.panchaka_avoid.includes(remainder)
      ? 'avoid'
      : policy.panchaka.clear.includes(remainder)
        ? 'support'
        : 'neutral';
    const house = (g: Graha) =>
      distance(Math.floor(pos[g].longitude / 30), lagna);
    const houses = bodies.map(house);
    const signByBody = Object.fromEntries(
      bodies.map((g) => [g, Math.floor(pos[g].longitude / 30)]),
    );
    const benefic = naturalBenefics(kb, signByBody, mod(moon - sun), defaults);
    const malefics = bodies.filter((g) => !benefic[g]);
    const latta = malefics.some((g) => {
      const n = yogas.election_latta.counts[g];
      return (
        mod(
          Math.floor((pos[g].longitude * 3) / 40) +
            Math.sign(n) * (Math.abs(n) - 1),
          27,
        ) === star
      );
    });
    const testimony = vedha.filter((v) => contains(v, t));
    const gates: Record<string, boolean | null> = {
      seventh_occupied: houses.includes(7),
      eighth_occupied: houses.includes(8),
      durmuhurta: active.has('durmuhurta'),
      varjyam: active.has('varjyam'),
      rikta_or_new: [4, 9, 14, 19, 24, 29, 30].includes(tithi),
      star_obstructed:
        latta || testimony.some((v) => v.blocked)
          ? true
          : testimony.length
            ? false
            : null,
      partner_tara_or_chandra_unsupportive: people.some(
        (p) =>
          p.taraDirection !== 'support' || p.chandraDirection !== 'support',
      ),
    };
    for (const { fact } of profile.lagna_and_calendar.hard) {
      const k = fact.split('.').pop()!;
      if (gates[k] == null) unknown.push(k);
      else if (gates[k]) blocked.push(k);
    }
    if (enabled('kharmas') && [8, 11].includes(Math.floor(sun / 30)))
      blocked.push('kharmas');
    if (enabled('panchaka') && moon >= 300) {
      if (activity === 'travel' && !input.direction)
        unknown.push('travel-direction');
      else if (activity !== 'travel' || input.direction === 'south')
        blocked.push('regional-panchaka');
    }
    if (enabled('adhika') || enabled('holashtak') || enabled('chaturmas')) {
      const month = grid.cal.lunation(t);
      if (enabled('adhika') && month.kind === 'adhika') blocked.push('adhika');
      if (
        (!month.name && enabled('holashtak')) ||
        (!day.sunriseMonth && enabled('chaturmas'))
      )
        unknown.push('lunar-month');
      if (
        enabled('holashtak') &&
        month.name === 'phalguna' &&
        tithi >= 8 &&
        tithi <= 15
      )
        blocked.push('holashtak');
      if (
        enabled('chaturmas') &&
        ((day.sunriseMonth === 'ashadha' && day.sunriseTithi! >= 11) ||
          ['shravana', 'bhadrapada', 'ashvina'].includes(day.sunriseMonth!) ||
          (day.sunriseMonth === 'kartika' && day.sunriseTithi! < 11))
      )
        blocked.push('chaturmas');
    }
    const soft: Record<string, Direction> = {};
    if (houses.includes(12)) soft.twelfth = 'avoid';
    if (
      bodies
        .filter((g) => benefic[g])
        .some((g) => [1, 4, 5, 7, 9, 10].includes(house(g)))
    )
      soft.benefic_angle_trine = 'support';
    if (malefics.some((g) => [3, 6, 11].includes(house(g))))
      soft.malefic_upachaya = 'support';
    if (active.has('amrit-kalam')) soft.amrit_kalam = 'support';
    const weekday = day.weekdayName;
    if (!blocked.length && !unknown.length) {
      if (yogas.sarvartha[weekday].includes(name)) soft.sarvartha = 'support';
      if (yogas.amrita_siddhi[weekday] === name) soft.amrita_siddhi = 'support';
      if (
        yogas.pushkar.weekdays.includes(weekday) &&
        yogas.pushkar.paksha_tithis.includes(((tithi - 1) % 15) + 1)
      )
        for (const k of ['dwi', 'tri'])
          if (yogas.pushkar[k].includes(name)) soft[k + '-pushkar'] = 'support';
      if (
        yogas.ravi.inclusive_star_distances_from_sun.includes(
          1 + mod(star - Math.floor((sun * 3) / 40), 27),
        )
      )
        soft.ravi_yoga = 'support';
      for (const k of ['guru', 'ravi'])
        if (weekday === yogas.pushya[k] && name === yogas.pushya.star)
          soft[k + '-pushya'] = 'support';
      if (
        activity === 'travel' &&
        input.direction === yogas.disha_shoola[weekday]
      )
        soft.disha_shoola = 'avoid';
    }
    const { lagna: lagnaDirection, ...limbDirections } = directions;
    const channels = {
      activityLimbs: [...Object.values(limbDirections), ...Object.values(soft)],
      electionLagna: [lagnaDirection],
      tara: people.map((p) => p.taraDirection),
      chandra: people.map((p) => p.chandraDirection),
      panchaka: [panchaka],
    };
    const resolved = resolveElection(channels);
    const status = blocked.length
      ? 'excluded'
      : unknown.length || !resolved
        ? 'limited'
        : 'eligible';
    return {
      ...base,
      startUtc: utcAtJulianDay(a),
      endUtc: utcAtJulianDay(b),
      status,
      tone:
        status === 'excluded'
          ? ('Take care' as const)
          : status === 'eligible'
            ? resolved
            : null,
      evidence: {
        values,
        quarter,
        people,
        remainder,
        panchaka,
        directions,
        channels,
        reliefs,
        soft,
        overlay,
        abhijitDay: active.has('abhijit-day'),
        blocked,
        unknown,
      },
    };
  }
  const windows = grid.cuts.slice(1).map((b, i) => evaluate(grid.cuts[i], b));
  const ranked = windows
    .filter((w) => w.status === 'eligible' && w.tone !== null)
    .sort(
      (a, b) =>
        policy.ranking.indexOf(a.tone!) - policy.ranking.indexOf(b.tone!) ||
        julian(a.startUtc) - julian(b.startUtc) ||
        julian(a.endUtc) - julian(b.endUtc),
    );
  return { admin: { windows, ranked } };
}
