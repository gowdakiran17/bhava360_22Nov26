import { setImmediate as yieldToRunner } from 'node:timers/promises';
import { beforeAll, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { dates, profiles, tierCAsha, zones } from './fixtures';
import { makeHarness } from './harness';
import { projectPeriod } from '../../packages/interpretation/src';
import { utcNanoseconds, localScheduleTime } from '../../packages/core/src';
import {
  label,
  message,
  reading as catalogueReading,
} from '../../packages/interpretation/src/period-copy';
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
        en: new Map<string, string>(),
        kn: new Map<string, string>(),
        hi: new Map<string, string>(),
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
          // Identical dated evidence can share a headline, including a weekly caution
          // when neither profile has a second supportive day to append.
          const headline = view.admin.evidence.headline;
          const signature = JSON.stringify(
            headline.sources.map((s) => [s.factor, s.readingId, s.window]),
          );
          if (headlines[locale].has(view.headline.text)) {
            expect
              .soft(headline.messageKey, context)
              .toMatch(
                /^headline-month-(slow(?:-change)?|span)$|^(headline-moon-area|go-gently-day-4|easiest-week-day)$/,
              );
            expect
              .soft(headlines[locale].get(view.headline.text), context)
              .toBe(signature);
          }
          headlines[locale].set(view.headline.text, signature);
          if (
            period === 'month' &&
            headline.sources[0]?.factor === 'slow-span'
          ) {
            expect(
              view.headline.text.split(/[.!?।]+/u).filter((x) => x.trim()),
            ).toHaveLength(headline.sources.length);
            expect(view.tone).toBe(view.details.tones.vedic);
          }
          const contact = headline.sources[0];
          if (
            contact?.contact &&
            headline.messageKey.startsWith('headline-contact')
          ) {
            const family = {
              sextile: '-harmonious',
              trine: '-harmonious',
              opposition: '-tension',
              square: '-tension',
              conjunction: '',
            }[contact.factor];
            expect(headline.messageKey).toBe('headline-contact' + family);
            if (contact.readingId?.startsWith('western.transit-pairs.')) {
              const pairText = catalogueReading(
                'western',
                contact.readingId,
                locale,
              )!;
              expect(view.headline.text.endsWith(pairText)).toBe(true);
              expect(
                view.bySystem.western.some((l) => l.text === pairText),
              ).toBe(false);
            }
          }
          const lines = texts(projectPeriod(view));
          expect
            .soft(new Set(lines).size, context + ' duplicate line')
            .toBe(lines.length);
          expect
            .soft(lines.join(' '), context)
            .not.toMatch(/\b(natal point|midheaven|rising)\b/i);
          if (locale !== 'en')
            expect(lines.join(' ')).not.toMatch(
              /GMT|\b(?:am|pm)\b|\p{Nd}+\s+(?:ಜನ|जन)॰?(?![\p{L}\p{M}])/iu,
            );
          if ('days' in facts.v) {
            expect(view.details.tones.vedic).toBeTruthy();
            expect(view.bestDays).not.toContain(facts.v.goGentlyDay);
          }
          if ('segments' in facts.v) {
            const day = facts.v;
            const at = utcNanoseconds(day.convention.anchorUtc);
            const sunrise = day.segments.find(
              (s) =>
                utcNanoseconds(s.startUtc) <= at &&
                at < utcNanoseconds(s.endUtc),
            )!;
            const vedic = day.dayTone;
            const opposed = view.admin.signals.filter(
              (s) =>
                s.system === 'western' &&
                s.contact &&
                s.contact.mover !== 'moon' &&
                (vedic === 'Supportive'
                  ? s.direction === 'caution'
                  : s.direction === 'support'),
            );
            if (view.tone !== view.details.tones.vedic) {
              expect(view.tone).toBe(label('tone/Steady', locale));
              expect(opposed.length).toBeGreaterThan(0);
              expect(
                sunrise.chandrashtama ||
                  (sunrise.tara === 7 && vedic === 'Take care'),
              ).toBe(false);
            }
            if (sunrise.chandrashtama) {
              const key = sunrise.reliefs.includes('chandra')
                ? 'chandrashtama-relieved'
                : 'chandrashtama';
              const expected = [1, 2, 3].map((i) =>
                message(
                  'modules/home/copy.yaml#messages/' + key + '-' + i,
                  locale,
                ),
              );
              expect
                .soft(
                  lines.some((l) => expected.some((e) => l.includes(e))),
                  context + ' sunrise copy',
                )
                .toBe(true);
            }
            const ranges = [
              ...view.avoid,
              ...(view.bestTime ? [view.bestTime] : []),
            ].sort((a, b) => a.startUtc.localeCompare(b.startUtc));
            for (const [i, r] of ranges.entries()) {
              if (i)
                expect(
                  ranges[i - 1].endUtc.localeCompare(r.startUtc),
                ).toBeLessThanOrEqual(0);
              for (const utc of [r.startUtc, r.endUtc]) {
                expect(localScheduleTime(utc, zones[0])).not.toMatch(
                  /T00:00:00/,
                );
              }
            }
          }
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

it('keeps the two January sunrise readings separate and personalises the March Vedic cards', () => {
  const a = profiles[0];
  for (const [date, tone] of [
    ['2027-01-06', 'Steady'],
    ['2027-01-07', 'Take care'],
  ] as const) {
    const sample = read(a, date, 'day', zones[0]);
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const view = sample.render(locale);
      expect(view.details.tones.vedic).toBe(label('tone/' + tone, locale));
      expect(view.tone).toBe(view.details.tones.vedic);
      const key = date.endsWith('06')
        ? 'chandrashtama-relieved'
        : 'chandrashtama';
      expect(
        texts(view).some((t) =>
          [1, 2, 3].some((i) =>
            t.includes(
              message(
                'modules/home/copy.yaml#messages/' + key + '-' + i,
                locale,
              ),
            ),
          ),
        ),
      ).toBe(true);
    }
  }
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const cards = [profiles[1], profiles[2], profiles[4]].map((p) => {
      const v = read(p, '2027-03-17', 'day', zones[0]).render(locale);
      return v.bySystem.vedic.map((l) => l.text).join(' ');
    });
    expect(new Set(cards).size).toBe(3);
  }
});

it('weights the January Jupiter and Saturn stays for all fixtures', () => {
  for (const person of profiles) {
    const { facts, reading } = read(person, '2027-01-06', 'month', zones[0]);
    if (!('slowTestimony' in facts.v)) throw new Error('Expected a month');
    for (const span of facts.v.slowTestimony)
      expect(span.end).toBeGreaterThan(span.start);
    if (['Asha', 'Meera', 'Ravi', 'Dev'].includes(person.name))
      expect(reading.details.tones.vedic).not.toBe('Take care');
  }
});

it('renders the daylight eighth, aspect families, and slow spans in the January pack', () => {
  for (const p of profiles) {
    const wed = read(p, '2027-01-06', 'day', zones[0]);
    const month = read(p, '2027-01-06', 'month', zones[0]);
    const week = read(p, '2027-01-07', 'week', zones[0]);
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const day = wed.render(locale);
      expect(day.avoid.some((r) => /8:08.*9:34/u.test(r.text))).toBe(true);
      const m = month.render(locale);
      expect(m.admin.evidence.headline.messageKey).toBe(
        p.name === 'Asha'
          ? 'headline-month-slow-change'
          : 'headline-month-slow',
      );
      expect(m.tone).toBe(label('tone/Steady', locale));
      expect(
        m.headline.text.split(/[.!?।]+/u).filter((s) => s.trim()),
      ).toHaveLength(2);
      const w = week.render(locale);
      const counts = new Map<string, number>();
      for (const d of w.strip)
        if (d.tone) counts.set(d.tone, (counts.get(d.tone) ?? 0) + 1);
      const sorted = [...counts].sort((a, b) => b[1] - a[1]);
      expect(w.tone).toBe(
        sorted[0][1] === sorted[1]?.[1]
          ? label('tone/Steady', locale)
          : sorted[0][0],
      );
      if (p.name === 'Meera' && locale === 'kn')
        expect(w.headline.text).toContain('ರಂದು');
    }
  }
  const asha = read(profiles[0], '2027-01-04', 'day', zones[0]);
  const ravi = read(profiles[1], '2027-01-08', 'day', zones[0]);
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const a = asha.render(locale),
      r = ravi.render(locale);
    expect(a.tone).toBe(label('tone/Supportive', locale));
    expect(a.admin.evidence.headline.messageKey).toBe(
      'headline-contact-tension',
    );
    expect(a.headline.text).toContain(
      {
        en: 'asks for balance',
        kn: 'ವ್ಯಕ್ತಿತ್ವ ಬಿಂದುವಿನ ನಡುವೆ ಸಮತೋಲನ',
        hi: 'संतुलन माँगता है',
      }[locale],
    );
    expect(r.headline.text).toContain(
      label('life-areas/catalog.yaml#friends-gains', locale),
    );
    expect(r.admin.headlineArea).toBe('friends-gains');
  }
}, 60000);

it('keeps the three January cautions and the localized month and contact copy', () => {
  for (const [index, date] of [
    [1, '09'],
    [2, '10'],
    [3, '10'],
  ] as const) {
    const day = read(profiles[index], '2027-01-' + date, 'day', zones[0]);
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const r = day.render(locale);
      expect(r.details.tones.vedic).toBe(label('tone/Take care', locale));
      expect(r.details.tones.western).toBe(label('tone/Supportive', locale));
      expect(r.tone).toBe(r.details.tones.vedic);
    }
  }
  for (const p of [profiles[1], profiles[2]]) {
    const month = read(p, '2027-01-04', 'month', zones[0]);
    for (const locale of ['en', 'kn', 'hi'] as const) {
      const lines = Object.entries(month.render(locale).admin.evidence)
        .filter(([k]) => k.startsWith('bySystem.vedic.'))
        .map(([, v]) => v.sources[0]);
      expect(lines.map((s) => s.readingId)).toContain(
        'vedic.transits.sade-sati-closing',
      );
      expect(lines.map((s) => s.factor)).toContain('antar');
      expect(lines.map((s) => s.factor)).not.toContain('pratyantar');
    }
  }
  const jan = read(profiles[0], '2027-01-04', 'month', zones[0]);
  expect(jan.render('en').headline.text).toBe(
    'For most of January, steady contributions to a group may bring lasting gains. From about January 25, as Jupiter changes sign, you may want to break a large learning goal into shorter steps.',
  );
  expect(jan.render('kn').headline.text).toBe(
    'ಜನವರಿಯ ಹೆಚ್ಚಿನ ಭಾಗದಲ್ಲಿ ತಂಡಕ್ಕೆ ನಿಯಮಿತವಾಗಿ ನೆರವಾದರೆ ದೀರ್ಘಕಾಲದ ಪ್ರಯೋಜನ ಸಿಗಬಹುದು. ಸುಮಾರು ಜನವರಿ 25ರಿಂದ ಗುರು ರಾಶಿ ಬದಲಿಸಿದ ನಂತರ, ದೊಡ್ಡ ಕಲಿಕೆಯ ಗುರಿಯನ್ನು ಸಣ್ಣ ಹಂತಗಳಾಗಿ ಹಂಚಿಕೊಳ್ಳಬಹುದು.',
  );
  expect(jan.render('hi').headline.text).toBe(
    'जनवरी के ज़्यादातर हिस्से में समूह में नियमित योगदान से लंबे समय तक लाभ मिल सकता है। लगभग 25 जनवरी से, जब गुरु राशि बदलता है, सीखने के बड़े लक्ष्य को छोटे चरणों में बाँट सकते हैं।',
  );
  const meera = read(profiles[2], '2027-01-06', 'day', zones[0]);
  for (const [locale, names] of [
    ['kn', 'ಸೂರ್ಯ, ಬುಧ, ಶುಕ್ರ ಮತ್ತು ಕೇತು'],
    ['hi', 'सूर्य, बुध, शुक्र और केतु'],
  ] as const) {
    expect(texts(projectPeriod(meera.render(locale))).join(' ')).toContain(
      names,
    );
  }
  const asha = read(profiles[0], '2027-01-07', 'day', zones[0]);
  expect(asha.reading.admin.evidence.headline.messageKey).toMatch(
    /^chandrashtama-[123]$/,
  );
});
