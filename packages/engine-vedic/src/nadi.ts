import type { EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import { birthWindow, type BirthDashaInput } from './dasha-common';
import {
  arc,
  bodies,
  distance,
  mod,
  planets,
  resource,
} from './strength-chart';
import { loadNadiMethod, nadiModule, provenance } from './nadi-method';

type Graha = (typeof bodies)[number];
export interface NadiAccess {
  audience: 'admin' | 'consumer';
  flags: Readonly<{ 'engine.nadi'?: boolean }>;
}
export interface NadiInput extends BirthDashaInput {
  latitude: number;
  longitude: number;
  period?: { antar: Graha; eventHouses: readonly number[] };
}

const set = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);
function byBody<T>(fn: (g: Graha) => T) {
  return Object.fromEntries(bodies.map((g) => [g, fn(g)])) as Record<Graha, T>;
}

export function nadiStar(longitude: number, periods: Catalogue['periods']) {
  const width = periods.star_width_arcseconds;
  const seconds = longitude * 3600;
  const star = Math.floor(seconds / width);
  const inside = seconds - star * width;
  const order = periods.lord_order as Graha[];
  const starLord = order[star % order.length];
  let limit = 0;
  for (let offset = 0; offset < order.length; offset++) {
    const subLord = order[(star + offset) % order.length];
    limit += (width * periods.sequence[subLord]) / periods.cycle_years;
    if (inside < limit)
      return {
        star: star + 1,
        pada: Math.floor((4 * inside) / width) + 1,
        starLord,
        subLord,
      };
  }
  throw new RangeError('Invalid KP longitude');
}

function bhavas(port: EphemerisPort, input: NadiInput, t: number) {
  const asc = port.ascendant(
    t,
    input.latitude,
    input.longitude,
    'krishnamurti',
  );
  const { mc } = port.solarGeometry(
    t,
    input.latitude,
    input.longitude,
    0,
    'krishnamurti',
  );
  const angles = [asc, mod(mc + 180), mod(asc + 180), mc];
  const spans = angles.map((a, i) => mod(angles[(i + 1) % 4] - a));
  if (
    spans.some((s) => s === 0) ||
    Math.abs(spans.reduce((a, b) => a + b, 0) - 360) > 1e-7
  )
    return null;
  const centres = angles.flatMap((a, i) =>
    [0, 1, 2].map((k) => mod(a + (k * spans[i]) / 3)),
  );
  const boundaries = centres.map((c, i) =>
    mod(c - mod(c - centres[(i + 11) % 12]) / 2),
  );
  return { lagnaSign: Math.floor(asc / 30), boundaries };
}

export function createNadi(
  port: EphemerisPort,
  kb: Catalogue,
  access?: NadiAccess,
) {
  let cached: ReturnType<typeof loadNadiMethod> | undefined;
  return (input: NadiInput) => {
    if (
      access?.audience !== 'admin' ||
      access.flags[nadiModule.featureFlag] !== true
    )
      return null;
    const method = (cached ??= loadNadiMethod());
    const { epoch, bounds } = birthWindow(input);
    const uncertain =
      input.timePrecision !== 'exact' && input.timePrecision !== 'known';
    const noHouses =
      input.timePrecision === 'unknown' || input.timePrecision === '±1 h';
    function sample(t: number) {
      const frame = noHouses ? null : bhavas(port, input, t);
      return {
        frame,
        positions: byBody((g) => {
          const node = g === 'rahu' || g === 'ketu';
          const p = port.longitude(t, node ? 'trueNode' : g, 'krishnamurti');
          const lon = g === 'ketu' ? mod(p.longitude + 180) : p.longitude;
          const index = frame?.boundaries.findIndex(
            (b, i) => mod(lon - b) < mod(frame.boundaries[(i + 1) % 12] - b),
          );
          return {
            sign: Math.floor(lon / 30),
            ...nadiStar(lon, kb.periods),
            house: index == null || index < 0 ? null : index + 1,
            boundaryFlag:
              frame?.boundaries.some((b) => arc(lon, b) <= 1) ?? null,
          };
        }),
      };
    }
    const { frame, positions } = sample(epoch.jdUt);
    // Sample the civil interval, including both limits, for unknown/approximate times.
    const steps = Math.max(1, Math.ceil(((bounds[1] - bounds[0]) * 1440) / 5));
    const checks = uncertain
      ? Array.from({ length: steps + 1 }, (_, i) =>
          sample(bounds[0] + ((bounds[1] - bounds[0]) * i) / steps),
        )
      : [];
    const stable = byBody((g) => {
      const p = positions[g];
      const same = (key: keyof typeof p) =>
        checks.every((c) => c.positions[g][key] === p[key]);
      const star = same('star');
      return {
        star: star ? p.star : null,
        pada: star && same('pada') ? p.pada : null,
        starLord: star ? p.starLord : null,
        subLord: star && same('subLord') ? p.subLord : null,
        sign: same('sign') ? p.sign : null,
        house: same('house') ? p.house : null,
        boundaryFlag: same('boundaryFlag') ? p.boundaryFlag : null,
      };
    });
    const housesReady =
      frame !== null &&
      checks.every((c) => c.frame?.lagnaSign === frame.lagnaSign) &&
      bodies.every((g) => stable[g].house !== null && stable[g].sign !== null);
    const rulers: Graha[] = resource(kb, 'signs/catalog').signs.map(
      (s: { lord: Graha }) => s.lord,
    );
    const aspects: Record<string, number[]> = resource(
      kb,
      'aspects/full-graha',
    ).inclusive_distances;
    const owned = byBody((g) =>
      housesReady
        ? rulers
            .flatMap((lord, i) =>
              lord === g ? [distance(i, frame!.lagnaSign)] : [],
            )
            .sort((a, b) => a - b)
        : [],
    );
    const combination = byBody((g) =>
      housesReady ? set([positions[g].house!, ...owned[g]]) : [],
    );
    const agency: Partial<
      Record<
        Graha,
        { dispositor: Graha; conjoined: Graha[]; aspectedBy: Graha[] }
      >
    > = {};
    if (housesReady)
      for (const node of ['rahu', 'ketu'] as const) {
        const s = positions[node].sign;
        const dispositor = rulers[s];
        const conjoined = planets.filter((g) => positions[g].sign === s);
        const aspectedBy = planets.filter((g) =>
          aspects[g].includes(distance(s, positions[g].sign)),
        );
        agency[node] = { dispositor, conjoined, aspectedBy };
        combination[node] = set([
          positions[node].house!,
          ...[dispositor, ...conjoined, ...aspectedBy].flatMap(
            (g) => combination[g],
          ),
        ]);
      }
    const rows = byBody((g) => {
      const p = stable[g];
      return {
        ...provenance,
        ...p,
        sign: p.sign === null ? null : p.sign + 1,
        owned: housesReady ? owned[g] : null,
        agency: agency[g] ?? null,
        pl: housesReady ? combination[g] : null,
        nl: housesReady && p.starLord ? combination[p.starLord] : null,
        sl: housesReady && p.subLord ? combination[p.subLord] : null,
      };
    });
    const knownStars = bodies.every((g) => rows[g].starLord !== null);
    const untenanted = bodies.filter(
      (g) => !bodies.some((p) => rows[p].starLord === g),
    );
    const selfStar = bodies.filter((g) => rows[g].starLord === g);
    const nlHouses = new Set(bodies.flatMap((g) => rows[g].nl ?? []));
    const chartPower = knownStars
      ? {
          ...provenance,
          untenanted,
          selfStar,
          powerPlanets: bodies.filter(
            (g) => untenanted.includes(g) || selfStar.includes(g),
          ),
          powerHouses: housesReady
            ? set(bodies.flatMap((g) => combination[g])).filter(
                (h) => !nlHouses.has(h),
              )
            : null,
        }
      : null;
    let gate = null;
    if (input.period) {
      const { antar, eventHouses } = input.period;
      if (
        !bodies.includes(antar) ||
        !eventHouses.length ||
        eventHouses.some((h) => !Number.isInteger(h) || h < 1 || h > 12)
      )
        throw new RangeError('Invalid Nadi period query');
      const row = rows[antar];
      if (chartPower && row.nl && row.pl) {
        const candidates = untenanted.includes(antar)
          ? set([...row.pl, ...row.nl])
          : row.nl;
        const witnesses = candidates.filter((h) => eventHouses.includes(h));
        const self = selfStar.includes(antar);
        const { nl, pl } = method.weights;
        const weights = !witnesses.length
          ? null
          : self
            ? { nl: nl / (pl + nl), pl: pl / (pl + nl) }
            : method.weights;
        // Each line votes once. A missing outcome line cannot supply a tie-break.
        const matches = (houses: number[]) =>
          houses.some((h) => eventHouses.includes(h));
        let tieBreak = null;
        if (weights && (self || row.sl)) {
          tieBreak =
            (matches(row.pl) ? weights.pl : 0) +
            (matches(row.nl) ? weights.nl : 0);
          if (!self && row.sl && matches(row.sl)) tieBreak += method.weights.sl;
        }
        gate = {
          ...provenance,
          antar,
          witnesses,
          fruitGate: witnesses.length > 0,
          weights,
          tieBreak,
          outcomeLine: witnesses.length ? (self ? row.nl : row.sl) : null,
        };
      }
    }
    return {
      ...provenance,
      admin: {
        ...provenance,
        rows,
        chartPower,
        gate,
        notes: method.locators,
        promise: 'unavailable' as const,
        timing: 'withheld' as const,
        transit: 'withheld' as const,
      },
      preview: { ...method.copy[housesReady ? 'quiet' : 'withheld'] },
    };
  };
}

// Preview only for an enabled staff caller; never pass the internal result to a consumer.
export function projectNadiPreview(
  result: ReturnType<ReturnType<typeof createNadi>>,
  locale: 'en' | 'kn' | 'hi',
) {
  if (!result || !['en', 'kn', 'hi'].includes(locale)) return null;
  return { text: result.preview[locale] };
}
