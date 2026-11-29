import type { EphemerisPort } from '@bhava360/core';
import type { VedicInput } from './index';
import { pointContext } from './point-context';
import { mod, resource } from './strength-chart';

const kala: Record<string, number> = {
  sun: 30,
  moon: 16,
  mars: 6,
  mercury: 8,
  jupiter: 10,
  venus: 12,
  saturn: 1,
};
function varnadaSign(lagna: number, hora: number) {
  const count = (sign: number) => (sign % 2 ? sign : 13 - sign);
  const a = count(lagna),
    b = count(hora);
  const n = mod(a % 2 === b % 2 ? a + b : Math.abs(a - b), 12) || 12;
  return n % 2 ? n : 13 - n;
}
export function createVedicSpecialLagnaEngine(port: EphemerisPort) {
  const context = pointContext(port),
    table = resource(context.kb, 'special-lagnas/calculations');
  const signs = resource(context.kb, 'signs/catalog').signs;
  return {
    id: 'vedic-special-lagnas',
    computeFacts(input: VedicInput) {
      const { chart, lagna, solar, convention, stableSun } =
        context.prepare(input);
      const sun = chart.grahas.sun,
        moon = chart.grahas.moon;
      const base =
        solar && port.longitude(solar.rise, 'sun', 'lahiri').longitude;
      const timed = (rate: number) =>
        solar && base !== null ? mod(base + rate * solar.hours) : null;
      const hora = timed(30);
      const ninthLord = (sign: number) =>
        signs[mod(sign - 1 + 8, 12)].lord as string;
      const remainder =
        lagna &&
        (kala[ninthLord(lagna.sign)] + kala[ninthLord(moon.sign)]) % 12;
      const indu =
        lagna && solar && mod(moon.longitude + ((remainder || 12) - 1) * 30);
      const record = (longitude: number | null) => ({
        tag: table.tag,
        visibility: table.visibility,
        longitude,
        sign: longitude === null ? null : Math.floor(longitude / 30) + 1,
      });
      return {
        convention,
        lagnas: {
          hora: record(hora),
          ghati: record(timed(75)),
          bhava: record(timed(15)),
          sree: record(
            lagna &&
              solar &&
              mod(lagna.longitude + mod((moon.longitude * 3) / 40, 1) * 360),
          ),
          indu: record(indu),
          pranapada: record(
            solar && stableSun
              ? mod(
                  sun.longitude +
                    ((solar.hours * 3600) /
                      convention.defaults.vighatiSeconds) *
                      table.pranapada_degrees_per_vighati +
                    [0, 240, 120][(sun.sign - 1) % 3],
                )
              : null,
          ),
          varnada: {
            tag: table.tag,
            visibility: table.visibility,
            sign:
              lagna && hora !== null
                ? varnadaSign(lagna.sign, Math.floor(hora / 30) + 1)
                : null,
          },
        },
      };
    },
  };
}
