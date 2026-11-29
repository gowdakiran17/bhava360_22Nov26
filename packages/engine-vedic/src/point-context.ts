import {
  localDayBounds,
  utcAtJulianDay,
  type EphemerisPort,
} from '@bhava360/core';
import { createVedicEngine, type VedicInput } from './index';
import { birthWindow } from './dasha-common';
import { horizonEvent } from './panchang-day';
import { loadCatalogue } from './catalogue';
import { mod } from './strength-chart';

export function pointContext(port: EphemerisPort) {
  const kb = loadCatalogue(),
    vedic = createVedicEngine(port);
  return {
    kb,
    prepare(input: VedicInput) {
      const chart = vedic.computeFacts(input);
      const at = chart.julianDayUt,
        known = input.timePrecision === 'known',
        unknown = input.timePrecision === 'unknown';
      const { bounds } = birthWindow(input);
      const times = [at];
      if (!known) {
        for (let t = bounds[0]; t < bounds[1]; t += (unknown ? 30 : 5) / 1440)
          times.push(t);
        times.push(bounds[1]);
      }
      const sunSign = chart.grahas.sun.sign;
      const stableSun =
        known ||
        times.every(
          (t) =>
            Math.floor(port.longitude(t, 'sun', 'lahiri').longitude / 30) +
              1 ===
            sunSign,
        );
      const asc = chart.lagna;
      const lagna =
        asc &&
        !chart.vargas.D1.positions.lagna?.unstable &&
        (known ||
          times.every(
            (t) =>
              Math.floor(
                port.ascendant(t, input.latitude, input.longitude, 'lahiri') /
                  30,
              ) +
                1 ===
              asc.sign,
          ))
          ? asc
          : null;
      const day = localDayBounds(chart.workingInstantUtc, input.timeZone);
      function event(offset: number, kind: 'rise' | 'set') {
        const d =
          offset === 0
            ? day
            : localDayBounds(chart.workingInstantUtc, input.timeZone, offset);
        return horizonEvent(
          port,
          d,
          'sun',
          kind,
          input.latitude,
          input.longitude,
          kb.observer.elevation_default_m,
          'apparent-upper-limb',
        );
      }
      function horizon() {
        if (unknown) return null;
        const today = event(0, 'rise');
        if (today === null) return null;
        const offset = at < today ? -1 : 0;
        const rise = offset === 0 ? today : event(-1, 'rise'),
          set = event(offset, 'set'),
          next = offset === 0 ? event(1, 'rise') : today;
        if (
          rise === null ||
          set === null ||
          next === null ||
          !(rise < set && set < next && rise <= at && at < next)
        )
          return null;
        if (!known && (bounds[0] < rise || bounds[1] >= next)) return null;
        return {
          rise,
          set,
          next,
          weekday: mod(day.weekday + offset, 7),
          hours: (at - rise) * 24,
          stableHalf: known || bounds[1] < set || bounds[0] >= set,
        };
      }
      const solar = horizon();
      const convention = {
        ...chart.convention,
        workingInstantUtc: chart.workingInstantUtc,
        defaults: {
          avasthaBodies: 'seven-classical-grahas',
          relationships: 'strengthChart',
          sunrise: 'apparent-upper-limb',
          vighatiSeconds: 24,
          approvedReadingIds: [] as string[],
        },
      };
      return {
        chart,
        at,
        known,
        unknown,
        times,
        stableSun,
        lagna: solar && lagna,
        solar,
        convention,
        sample: (t: number) =>
          t === at
            ? chart
            : vedic.computeFacts({
                ...input,
                birthInstantUtc: utcAtJulianDay(t),
                timePrecision: 'known',
              }),
      };
    },
  };
}
