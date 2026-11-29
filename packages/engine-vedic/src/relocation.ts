import type { EphemerisPort } from '@bhava360/core';
import { readFileSync } from 'node:fs';
import { createVedicEngine, type VedicFacts, type VedicInput } from './index';

type Destination = Pick<VedicInput, 'latitude' | 'longitude' | 'timeZone'> & {
  id: string;
};

export interface VedicRelocationInput {
  natal: VedicInput;
  destinations: readonly Destination[];
  workLinked?: boolean;
}

const defaults = {
  destinationWork: 'changed-into-tenth',
  houseSystem: 'whole-sign-only',
  destinationZone: 'label-only',
  compare_limit: 3,
  tone: 'withheld-without-dasha-and-transit',
} as const;

function lagna(chart: VedicFacts) {
  if (
    !chart.lagna ||
    (chart.convention.timePrecision === 'approximate' &&
      chart.vargas.D1.positions.lagna?.unstable)
  )
    return null;
  return { sign: chart.lagna.sign, degree: chart.lagna.longitude % 30 };
}

export function createVedicRelocationEngine(port: EphemerisPort) {
  const vedic = createVedicEngine(port);
  return {
    id: 'vedic-relocation' as const,
    computeFacts({
      natal: input,
      destinations,
      workLinked = false,
    }: VedicRelocationInput) {
      if (
        destinations.length < 1 ||
        destinations.length > defaults.compare_limit
      )
        throw new RangeError('Expected one to three destinations');

      const birth = vedic.computeFacts(input);
      const natalLagna = lagna(birth);
      const natalGrahas = Object.entries(birth.grahas).map(([graha, body]) => ({
        graha,
        longitude: body.longitude,
        house: natalLagna && body.house,
      }));
      return {
        convention: {
          ...birth.convention,
          birthInstantUtc: input.birthInstantUtc,
          workingInstantUtc: birth.workingInstantUtc,
          defaults: { ...defaults },
        },
        natal: { lagna: natalLagna, grahas: natalGrahas },
        destinations: destinations.map(
          ({ id, latitude, longitude, timeZone }) => {
            // Keep the natal zone for birthEpoch's unknown-time working noon.
            const chart = vedic.computeFacts({ ...input, latitude, longitude });
            const relocated = natalLagna && lagna(chart);
            const grahas = (
              Object.keys(chart.grahas) as (keyof VedicFacts['grahas'])[]
            ).map((graha) => {
              const natalHouse = relocated && birth.grahas[graha].house;
              const destinationHouse = relocated && chart.grahas[graha].house;
              const changed = relocated && natalHouse !== destinationHouse;
              return {
                graha,
                longitude: chart.grahas[graha].longitude,
                natalHouse,
                destinationHouse,
                changed,
                'checker.city.changed_house': changed,
              };
            });
            const travel = grahas.flatMap((row) =>
              row.changed &&
              (row.destinationHouse === 3 ||
                row.destinationHouse === 9 ||
                row.destinationHouse === 12)
                ? [
                    {
                      graha: row.graha,
                      'checker.relocation.travel_house': row.destinationHouse,
                    },
                  ]
                : [],
            );
            return {
              id,
              timeZone,
              lagna: relocated,
              grahas,
              travel,
              withheld: relocated ? null : ('birth-time-unstable' as const),
              'relocation.ascendant_changed':
                relocated && relocated.sign !== natalLagna?.sign,
              'checker.relocation.work_linked': workLinked,
              'checker.house-relocation.destination-work':
                relocated &&
                workLinked &&
                grahas.some(
                  (row) => row.changed && row.destinationHouse === 10,
                ),
            };
          },
        ),
      };
    },
  };
}

type Result = ReturnType<
  ReturnType<typeof createVedicRelocationEngine>['computeFacts']
>;

export function projectVedicRelocation(
  result: Result,
  approved: ReadonlySet<string>,
  locale: 'en' | 'kn' | 'hi',
): { text: string }[] {
  if (!['en', 'kn', 'hi'].includes(locale)) return [];
  const ids = new Set<string>();
  for (const place of result.destinations) {
    if (place.withheld) continue;
    if (place['relocation.ascendant_changed'])
      ids.add('vedic.relocation.changed-lagna');
    if (place.travel.length)
      ids.add('vedic.relocation.check-house-relocation-destination');
    if (
      place['checker.relocation.work_linked'] &&
      place['checker.house-relocation.destination-work']
    )
      ids.add('vedic.relocation.check-house-relocation-destination-work');
  }
  const allowed = [...ids].filter((id) => approved.has(id));
  if (!allowed.length) return [];
  function bundle(path: string) {
    return JSON.parse(
      readFileSync(
        new URL('../../../kb/dist-json/' + path + '.json', import.meta.url),
        'utf8',
      ),
    );
  }
  const rules = bundle('admin/vedic').rules;
  const readings = bundle('public/vedic').readings;
  const messages = bundle('public/locales/' + locale).messages;
  return allowed.flatMap((id) => {
    const text = messages[readings[rules[id]?.public_key]?.user_text];
    return typeof text === 'string' ? [{ text }] : [];
  });
}
