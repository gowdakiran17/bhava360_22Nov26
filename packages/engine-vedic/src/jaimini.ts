import type { EphemerisPort } from '@bhava360/core';
import type { Catalogue } from './catalogue';
import type { VedicFacts, VedicInput } from './index';
import { type JaiminiCatalogue, type Scheme } from './jaimini-catalogue';
import { birthWindow, type TimePrecision } from './dasha-common';
import {
  defaults,
  strengthChart,
  resource,
  mod,
  mapValues,
  planets,
  bodies,
} from './strength-chart';
import { computeBala } from './bala';
import { dualLord } from './dual-lord';
import { vargaSign } from './vargas';

export interface JaiminiInput extends Omit<VedicInput, 'timePrecision'> {
  timePrecision: TimePrecision;
  karakaScheme?: Scheme;
  karakamshaMode?: 'karakamsa' | 'lagnamsa' | 'd1-projection';
  arudhaVariant?: 'exception-tenth' | 'raw-no-exception';
}
type Positions = Record<string, number>;
export function rankKarakas(
  lon: Positions,
  table: JaiminiCatalogue['karakas'],
  scheme: Scheme,
): Record<string, string | null> {
  const roles = table.schemes[scheme],
    width = table.sign_width_arcsec / 3600;
  const candidates =
    scheme === 'seven'
      ? table.classical_candidates
      : [...table.classical_candidates, table.eight_addition];
  const scores = candidates
    .map((body) => ({
      body,
      score:
        body === table.eight_addition
          ? width - (lon[body] % width)
          : lon[body] % width,
    }))
    .sort((a, b) => b.score - a.score);
  const complete = scores.every((v) => Number.isFinite(v.score));
  return Object.fromEntries(
    roles.map((role, i) => [
      role,
      complete &&
      scores[i - 1]?.score !== scores[i].score &&
      scores[i + 1]?.score !== scores[i].score
        ? scores[i].body
        : null,
    ]),
  );
}
export function fixedKarakas(
  table: Record<string, string>,
  totals: Record<string, number | null>,
) {
  return Object.fromEntries(
    Object.entries(table).map(([role, definition]) => {
      const pair = /^stronger (\w+) or (\w+)$/.exec(definition.toLowerCase());
      if (!pair) return [role, definition.toLowerCase()];
      const [, a, b] = pair,
        x = totals[a],
        y = totals[b];
      return [role, x == null || y == null || x === y ? null : x > y ? a : b];
    }),
  );
}
function signFacts(pos: Positions, table: JaiminiCatalogue) {
  const groups = table.targets.map((_, s) =>
    bodies.filter((g) => pos[g] === s),
  );
  return table.targets.map((targets, ref) => {
    const reverse = pos.ketu === ref,
      at = (n: number) => mod(ref + (reverse ? -1 : 1) * (n - 1), 12);
    function pairs(offsets: Record<string, number>) {
      return Object.entries(offsets).map(([n, m]) => {
        const a = at(Number(n)),
          b = at(m),
          interveners = groups[a],
          blockers = groups[b];
        const outcome = !interveners.length
          ? 'absent'
          : interveners.length === blockers.length
            ? 'unresolved'
            : interveners.length > blockers.length
              ? 'survives'
              : 'obstructed';
        return {
          interventionSign: a + 1,
          obstructionSign: b + 1,
          interveners,
          blockers,
          outcome,
        };
      });
    }
    const special = groups[at(3)].filter((g) =>
      table.argala.special_malefics.includes(g),
    );
    return {
      sign: ref + 1,
      drishti: {
        targets: targets.map((t) => t + 1),
        occupants: groups[ref],
        aspectingOccupants: table.targets.flatMap((row, i) =>
          row.includes(ref) ? groups[i] : [],
        ),
      },
      argala: {
        reverse,
        primary: pairs(table.argala.primary),
        secondary: pairs(table.argala.secondary),
        specialThird: {
          sign: at(3) + 1,
          bodies: special,
          present: special.length >= 3,
        },
      },
    };
  });
}
export function computeJaimini(
  port: EphemerisPort,
  kb: Catalogue,
  table: JaiminiCatalogue,
  f: VedicFacts,
  input: JaiminiInput,
) {
  const scheme = input.karakaScheme ?? table.karakas.default_scheme,
    mode = input.karakamshaMode ?? 'karakamsa',
    variant = input.arudhaVariant ?? 'exception-tenth';
  if (
    !['seven', 'eight'].includes(scheme) ||
    !['karakamsa', 'lagnamsa', 'd1-projection'].includes(mode) ||
    !['exception-tenth', 'raw-no-exception'].includes(variant)
  )
    throw new RangeError('Unknown Jaimini convention');
  const c = strengthChart(kb, f, defaults);
  const { shadbala } = computeBala(
    kb,
    port,
    c,
    defaults,
    f.julianDayUt,
    input.latitude,
    input.longitude,
    0,
  );
  const sthira = fixedKarakas(
    table.sthira,
    mapValues(planets, (g) =>
      input.timePrecision === '±1 h' ? null : shadbala[g].total,
    ),
  );
  const d9 = kb.methods.find((m) => m.chart === 'D9')!;
  const dignity = resource(kb, 'dignity/sign-dignities').grahas;
  const { bounds } = birthWindow(input);
  const lagnaAllowed =
    input.timePrecision !== 'unknown' && input.timePrecision !== '±1 h';
  function examine(lon: Positions, asc: number | null, anchorAsc = asc) {
    const signs = mapValues(bodies, (g) => Math.floor(lon[g] / 30));
    const roles = rankKarakas(lon, table.karakas, scheme);
    const anchor =
      mode === 'lagnamsa'
        ? anchorAsc
        : roles.AK === null
          ? null
          : lon[roles.AK];
    const anchorSign = anchor === null ? null : vargaSign(d9, anchor);
    const occupants =
      anchorSign === null
        ? null
        : bodies.filter(
            (g) =>
              (mode === 'd1-projection'
                ? signs[g] + 1
                : vargaSign(d9, lon[g])) === anchorSign,
          );
    const owners = table.padas.rulers.map((r, s) => {
      const pair = table.dual.pairs[c.signs[s].id];
      if (!pair) return r;
      return dualLord(
        s,
        pair[0],
        pair[1],
        signs,
        table.padas.rulers,
        (a, b) => a === b || table.targets[a].includes(b),
        (g) => dignity[g]?.exaltation === c.signs[signs[g]].id,
        (g) =>
          g === 'ketu' || g === 'rahu' ? 30 - (lon[g] % 30) : lon[g] % 30,
      );
    });
    const padas = Array.from({ length: 12 }, (_, h) => {
      if (asc === null) return null;
      const source = (Math.floor(asc / 30) + h) % 12,
        lord = owners[source];
      if (!lord) return null;
      const raw = mod(2 * signs[lord] - source, 12);
      const apply =
        variant === 'exception-tenth' &&
        table.padas.calculation.exception_when_raw_distance.includes(
          mod(raw - source, 12) + 1,
        );
      return {
        source: source + 1,
        lord,
        sign:
          1 +
          mod(raw + (apply ? table.padas.calculation.advance_from_raw : 0), 12),
      };
    });
    return { roles, anchorSign, occupants, padas, signs, owners };
  }
  const center = examine(
    c.lon,
    lagnaAllowed ? c.asc : null,
    lagnaAllowed ? (f.lagna?.longitude ?? null) : null,
  );
  const roles = { ...center.roles },
    padas = [...center.padas],
    owners = [...center.owners];
  let stableAnchor = true,
    stableOccupants = true;
  const rows = signFacts(center.signs, table);
  // Re-evaluate sign relationships only when a graha changes its D1 sign.
  const stableSigns = mapValues(bodies, () => true);
  const seen = new Set([bodies.map((g) => center.signs[g]).join(',')]);
  const stableRows = rows.map(() => ({ drishti: true, argala: true }));
  const steps = Math.ceil((bounds[1] - bounds[0]) * 2880);
  for (let i = 0; i <= steps; i++) {
    const t = bounds[0] + ((bounds[1] - bounds[0]) * i) / steps;
    const lon: Positions = {};
    for (const body of [...planets, 'rahu'] as const) {
      const value = port.longitude(
        t,
        body === 'rahu'
          ? input.nodeType === 'true'
            ? 'trueNode'
            : 'meanNode'
          : body,
        'lahiri',
      );
      if (value.flag !== f.convention.ephemerisFlag)
        throw new Error('Inconsistent Jaimini ephemeris');
      lon[body] = value.longitude;
    }
    lon.ketu = (lon.rahu + 180) % 360;
    const next = examine(
      lon,
      lagnaAllowed
        ? port.ascendant(t, input.latitude, input.longitude, 'lahiri')
        : null,
    );
    for (const role of Object.keys(roles))
      if (roles[role] !== next.roles[role]) roles[role] = null;
    stableAnchor &&=
      next.anchorSign === center.anchorSign &&
      (mode === 'lagnamsa' || next.roles.AK === center.roles.AK);
    stableOccupants &&= next.occupants?.join() === center.occupants?.join();
    for (let j = 0; j < 12; j++) {
      if (owners[j] !== next.owners[j]) owners[j] = null;
      if (
        padas[j]?.sign !== next.padas[j]?.sign ||
        padas[j]?.lord !== next.padas[j]?.lord ||
        padas[j]?.source !== next.padas[j]?.source
      )
        padas[j] = null;
    }
    const key = bodies.map((g) => next.signs[g]).join(',');
    if (!seen.has(key)) {
      for (const g of bodies)
        stableSigns[g] &&= center.signs[g] === next.signs[g];
      seen.add(key);
      signFacts(next.signs, table).forEach((row, j) => {
        for (const field of ['argala', 'drishti'] as const)
          stableRows[j][field] &&=
            JSON.stringify(row[field]) === JSON.stringify(rows[j][field]);
      });
    }
  }
  const karakamsha =
    stableAnchor && center.anchorSign !== null
      ? {
          sign: center.anchorSign,
          chart: mode === 'd1-projection' ? 'D1' : 'D9',
          occupants: stableOccupants ? center.occupants : null,
        }
      : null;
  const resolvedSigns = rows.map((row, j) => ({
    sign: row.sign,
    drishti: stableRows[j].drishti ? row.drishti : null,
    argala: stableRows[j].argala ? row.argala : null,
  }));
  const dualLords = Object.fromEntries(
    Object.keys(table.dual.pairs).map((name) => [
      name,
      owners[c.signs.findIndex((s) => s.id === name)],
    ]),
  );
  const lordArgala = Object.fromEntries(
    Object.entries(dualLords).map(([name, g]) => [
      name,
      g && stableSigns[g] ? resolvedSigns[center.signs[g]].argala : null,
    ]),
  );
  type PadaKey = `A${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`;
  const entries = Object.fromEntries(
    padas.map((p, i) => ['A' + (i + 1), p]),
  ) as Record<PadaKey, (typeof padas)[number]>;
  return {
    admin: {
      convention: {
        karakaScheme: scheme,
        karakamshaMode: mode,
        arudhaVariant: variant,
        dualLordProfile: table.dual.profile,
        variantId: [scheme, mode, variant, table.dual.profile].join('/'),
        strengthProfile: 'parashari-strength-v1',
        timePrecision: input.timePrecision,
        nodeType: f.convention.nodeType,
      },
      charaKarakas: roles,
      karakamsha,
      arudhas: {
        ...entries,
        AL: padas[0],
        UL: padas[11],
        secondFromUL: padas[11] ? (padas[11].sign % 12) + 1 : null,
      },
      dualLords,
      lordArgala,
      signs: resolvedSigns,
      sthiraKarakas: sthira,
    },
  };
}
