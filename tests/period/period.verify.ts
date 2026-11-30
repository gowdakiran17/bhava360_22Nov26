import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { beforeAll, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { dates, profiles, tierCAsha, zones } from './fixtures';
import { makeHarness } from './harness';
import { projectPeriod } from '../../packages/interpretation/src';
import { label } from '../../packages/interpretation/src/period-copy';
import type { Signal } from '../../packages/interpretation/src';

let read: Awaited<ReturnType<typeof makeHarness>>;
beforeAll(async () => {
  read = await makeHarness();
});
const periods = ['day', 'week', 'month'] as const;
const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
function texts(value: unknown): string[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([k, v]) =>
    k === 'text' && typeof v === 'string' ? [v] : texts(v),
  );
}
// A moving body in contact with a natal luminary is dated evidence. A
// zodiac sign shared by everyone with that placement cannot explain a line.
function bareSign(s: Signal) {
  if (s.personalAnchor !== 'luminary') return false;
  if (s.system === 'western') {
    const points = s.evidence.slice(-2);
    return !(
      points.length === 2 &&
      /^(sun|moon|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|new|full)$/.test(
        points[0],
      ) &&
      /^(sun|moon)$/.test(points[1])
    );
  }
  if (s.system === 'vedic') {
    if (s.evidence.some((id) => /^vedic\.transits\./.test(id))) return false;
    return ![
      'sav',
      'best-time',
      'avoid-window',
      'day-tone',
      'best-day',
      'go-gently-day',
      'tomorrow-tone',
      'tomorrow-change',
      'ingress',
      'sankranti',
      'direct-station',
      'retrograde-station',
    ].includes(s.factor);
  }
  return true;
}
it('rejects an undated natal luminary sign as the sole explanation', () => {
  for (const system of ['western', 'vedic'] as const)
    for (const body of ['moon', 'sun']) {
      const factor = body + '-sign';
      expect(
        bareSign({
          system,
          factor,
          personalAnchor: 'luminary',
          evidence: [system, factor, 'aries'],
          readingId: null,
          window: { startUtc: '', endUtc: '' },
          layer: 'base',
          direction: 'context',
          lifeAreas: [],
          needs: { birthTime: false },
          tag: 'test',
        }),
      ).toBe(true);
    }
});
let identical = 0,
  pairs = 0,
  distinctEvidenceSameText = 0;
it.each(dates)(
  'compares all five profiles across each period on %s',
  async (date) => {
    for (const period of periods) {
      await yieldToRunner();
      const headlines = {
        en: new Set<string>(),
        kn: new Set<string>(),
        hi: new Set<string>(),
      };
      const samples = profiles.map((p) => {
        const { reading, visible, facts, render } = read(
          p,
          date,
          period,
          zones[0],
        );
        for (const locale of ['en', 'kn', 'hi'] as const) {
          const view = locale === 'en' ? reading : render(locale);
          const context = [p.name, date, period, locale].join(' ');
          expect
            .soft(
              headlines[locale].has(view.headline.text),
              context + ' duplicate headline: ' + view.headline.text,
            )
            .toBe(false);
          headlines[locale].add(view.headline.text);
          const lines = texts(projectPeriod(view));
          expect
            .soft(new Set(lines).size, context + ' duplicate line')
            .toBe(lines.length);
          expect
            .soft(lines.join(' '), context)
            .not.toMatch(/\b(natal point|midheaven|rising)\b/i);
          const counts = { vedic: 0, western: 0, numerology: 0 };
          const lead = view.admin.evidence.headline.sources[0];
          if (lead) counts[lead.system]++;
          for (const [path, item] of Object.entries(view.admin.evidence)) {
            expect
              .soft(item.messageKey, context)
              .not.toMatch(
                /headline-continuity|Steady-2|chapter-background|tomorrow-(tone|change)|headline-change/,
              );
            if (/^(bySystem|highlights)\./.test(path))
              counts[item.sources[0].system]++;
            for (const signal of item.sources) {
              expect
                .soft(['uranus', 'neptune', 'pluto'])
                .not.toContain(signal.contact?.target);
              if (period !== 'day')
                expect.soft(signal.factor).not.toBe('personal-day');
            }
          }
          for (const sys of ['vedic', 'western', 'numerology'] as const)
            expect
              .soft(counts[sys], context + ' ' + sys)
              .toBeLessThanOrEqual(
                period === 'day' ? (sys === 'numerology' ? 1 : 2) : 3,
              );
          if (period === 'week' && view.admin.headlineArea) {
            const area = label(
              'life-areas/catalog.yaml#' + view.admin.headlineArea,
              locale,
            )!;
            expect
              .soft(
                view.highlights.some((h) => h.area === area) ||
                  !!view.bestDaysLine?.text.includes(area),
                context + ' area ' + area,
              )
              .toBe(true);
          }
        }
        const evidence = Object.values(reading.admin.evidence).flatMap(
          (e) => e.sources,
        );
        expect(evidence.length).toBeGreaterThan(0);
        for (const line of Object.values(reading.admin.evidence)) {
          expect(line.sources.length > 0 && line.sources.every(bareSign)).toBe(
            false,
          );
        }
        const rendered = texts(visible);
        expect(rendered.length).toBeGreaterThan(0);
        return {
          facts: hash(facts),
          evidence: hash(
            [...new Set(evidence.map((s) => JSON.stringify(s)))].sort(),
          ),
          text: hash(rendered),
        };
      });
      for (const [i, a] of samples.entries())
        for (const b of samples.slice(i + 1)) {
          pairs++;
          if (a.text === b.text) {
            identical++;
            if (a.evidence !== b.evidence) distinctEvidenceSameText++;
          }
          if (a.facts !== b.facts) expect(a.evidence).not.toBe(b.evidence);
        }
    }
    if (date === dates.at(-1))
      console.info(
        'Identical whole-reading texts:',
        identical,
        '/',
        pairs,
        '; with different evidence:',
        distinctEvidenceSameText,
      );
  },
  60000,
);
it.each(periods)(
  'switches profiles, dates and zones without cache bleed (%s)',
  async (period) => {
    const a = () =>
      JSON.stringify(read(profiles[0], dates[0], period, zones[0]));
    const first = a();
    for (const [p, d, z] of [
      [profiles[1], dates[0], zones[0]],
      [profiles[0], dates[9], zones[0]],
      [profiles[0], dates[0], zones[1]],
    ] as const) {
      const switched = read(p, d, period, z);
      const isolated = await makeHarness();
      expect(JSON.stringify(switched)).toBe(
        JSON.stringify(isolated(p, d, period, z)),
      );
      expect(hash(switched.reading.admin.evidence)).not.toBe(
        hash(JSON.parse(first).reading.admin.evidence),
      );
      expect(a()).toBe(first);
    }
  },
  60000,
);
it.each(
  [profiles[4], tierCAsha].flatMap((person) =>
    periods.map((period) => ({ person, period })),
  ),
)(
  'checks Tier C $person.name for $period',
  ({ person: p, period }) => {
    const { reading, visible, signals } = read(p, dates[0], period, zones[0]);
    const sources = Object.values(reading.admin.evidence).flatMap(
      (e) => e.sources,
    );
    expect(
      signals
        .filter((s) => s.system === 'numerology')
        .map((s) => s.factor)
        .sort(),
    ).toEqual(['personal-day', 'personal-month', 'personal-year']);
    expect(
      signals.some(
        (s) =>
          s.system === 'vedic' &&
          ['chandra', 'jupiter-phase', 'saturn-phase', 'tara'].includes(
            s.factor,
          ),
      ),
    ).toBe(true);

    for (const s of [...signals, ...sources]) {
      expect(s.needs.birthTime).toBe(false);
      expect(['angle', 'lagna-lord']).not.toContain(s.personalAnchor);
      if (s.system === 'western') {
        expect(s.evidence).not.toEqual(expect.arrayContaining(['asc']));
        expect(s.evidence).not.toEqual(expect.arrayContaining(['mc']));
      }
      expect(s.factor).not.toMatch(/lagna|\bsav\b|\bbav\b|natal-house|angle/i);
    }
    expect(visible.bySystem.vedic.length).toBeGreaterThan(0);
    expect(visible.bySystem.numerology.length).toBeGreaterThan(0);
    expect(visible.headline).toBeTruthy();
    expect(
      Object.values(reading.admin.evidence).filter(
        (e) => e.messageKey === 'add-birth-time',
      ),
    ).toHaveLength(1);
    expect(
      texts(visible).filter((t) => t === visible.addBirthTime?.text),
    ).toHaveLength(1);
    if (p.name === 'Dev' && period === 'day') {
      const contacts = signals.flatMap((s) => (s.contact ? [s] : []));
      expect(contacts.length).toBeGreaterThan(0);
      expect(
        contacts.every(
          (s) =>
            ['uranus', 'neptune', 'pluto'].includes(s.contact!.target) ||
            (!s.window.exactUtc &&
              ['jupiter', 'saturn', 'uranus', 'neptune', 'pluto'].includes(
                s.contact!.mover,
              )),
        ),
      ).toBe(true);
      expect(visible.bySystem.western).toEqual([]);
      return;
    }
    expect(
      visible.bySystem.western.length,
      'expected a planet-only Western reading',
    ).toBeGreaterThan(0);
  },
  60000,
);
