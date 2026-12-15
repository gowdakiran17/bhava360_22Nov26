import { utcAtJulianDay, type EphemerisPort } from '@bhava360/core';
import type { Catalogue, YearClock } from './catalogue';
import { lunarSeed, type BirthDashaInput, type Period } from './dasha-common';

export type WheelInput = BirthDashaInput & { yearClock?: YearClock };

export function kalachakra(port: EphemerisPort, kb: Catalogue, input: WheelInput, admin: boolean) {
  if (!admin || input.timePrecision === 'unknown') return null;
  const cfg = kb.resources['vedic/dashas/kalachakra/periods.yaml'];
  const { stable, star: quarter, fraction, epoch } = lunarSeed(port, input, cfg.pada_width_arcseconds);
  if (!stable) return null;
  const star = Math.floor(quarter / 4) + 1;
  const group = Object.keys(cfg.groups).find(k => cfg.groups[k].stars_one_based.includes(star));
  if (!group) throw new RangeError('Missing Kalachakra group');
  const sister = group.slice(0, -1) + (group.endsWith('1') ? '2' : '1');
  const stream: string[] = [group, sister].flatMap(k => cfg.groups[k].padas.flat());
  const offset = 9 * (quarter % 4);
  const signs = stream.slice(offset).concat(stream.slice(0, offset));
  const weight = (sign: string): number => cfg.sign_years[sign];
  const total = (list: string[]) => list.reduce((sum, s) => sum + weight(s), 0);
  const days = Number(cfg.year_days[input.yearClock ?? cfg.default_year]);
  if (!(days > 0)) throw new RangeError('Invalid Kalachakra clock');
  const instant = (years: number) => utcAtJulianDay(epoch.jdUt + years * days);
  let start = -fraction * total(signs.slice(0, 9));
  let i = 0;
  while (start + weight(signs[i]) <= 0) start += weight(signs[i++]);
  const timeline: Period[] = [];
  for (const lord of signs.slice(i, i + 9)) {
    const children = signs.slice(i, i + 9);
    const duration = weight(lord);
    const sum = total(children);
    let elapsed = 0;
    timeline.push({
      lord, level: 'maha', startUtc: instant(start), endUtc: instant(start + duration),
      children: children.map(child => {
        const startUtc = instant(start + duration * elapsed / sum);
        elapsed += weight(child);
        return { lord: child, level: 'antar', startUtc, endUtc: instant(start + duration * elapsed / sum) };
      }),
    });
    start += duration;
    i++;
  }
  return timeline;
}
