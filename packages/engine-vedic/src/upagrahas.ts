import type { EphemerisPort } from '@bhava360/core';
import type { VedicInput } from './index';
import { pointContext } from './point-context';
import { distance, mod, resource } from './strength-chart';

export function createVedicUpagrahaEngine(port: EphemerisPort) {
  const context = pointContext(port),
    table = resource(context.kb, 'upagrahas/points');
  return {
    id: 'vedic-upagrahas',
    computeFacts(input: VedicInput) {
      const { chart, at, stableSun, lagna, solar, convention } =
        context.prepare(input);
      const point = (value: number | null) => {
        const longitude = value === null ? null : mod(value);
        const sign = longitude === null ? null : Math.floor(longitude / 30) + 1;
        return {
          tag: table.tag,
          visibility: table.visibility,
          longitude,
          sign,
          house: lagna && sign && distance(sign, lagna.sign),
          nakshatra:
            longitude === null ? null : Math.floor((longitude * 3) / 40) + 1,
          pada:
            longitude === null
              ? null
              : (Math.floor((longitude * 3) / 10) % 4) + 1,
        };
      };
      const dhuma = mod(chart.grahas.sun.longitude + 400 / 3),
        vyatipata = mod(-dhuma),
        parivesha = mod(vyatipata + 180),
        indrachapa = mod(-parivesha),
        upaketu = mod(indrachapa + 50 / 3);
      let start: number | null = null,
        mid: number | null = null;
      if (lagna && solar?.stableHalf) {
        const day = at < solar.set;
        const first = day ? solar.rise : solar.set,
          end = day ? solar.set : solar.next;
        const width = (end - first) / 8;
        const slot = mod(6 - solar.weekday - (day ? 0 : 4), 7);
        start = first + width * slot;
        mid = start + width / 2;
      }
      const saturnPoint = (jd: number | null, variant: string) => ({
        ...point(
          jd === null
            ? null
            : port.ascendant(jd, input.latitude, input.longitude, 'lahiri'),
        ),
        variant,
        julianDayUt: jd,
      });
      return {
        convention,
        points: {
          dhuma: point(stableSun ? dhuma : null),
          vyatipata: point(stableSun ? vyatipata : null),
          parivesha: point(stableSun ? parivesha : null),
          indrachapa: point(stableSun ? indrachapa : null),
          upaketu: point(stableSun ? upaketu : null),
          gulika: saturnPoint(start, 'saturn-segment-start'),
          mandi: saturnPoint(mid, 'saturn-segment-midpoint'),
        },
      };
    },
  };
}
