import { expect, it } from 'vitest';
import { buildHome } from './home';
import { profiles } from '../../../../tests/period/fixtures';
import { calendarDate } from '@bhava360/core';
const profile = (index: number) => ({
  ...profiles[index],
  id: profiles[index].name,
  city: ['Bengaluru', 'Mysuru', 'Delhi', 'Mumbai', 'Chennai'][index],
  timePrecision: index === 4 ? ('unknown' as const) : ('known' as const),
});
const home = (index: number, period: 'today' | 'week' | 'month') =>
  buildHome(
    profile(index),
    period,
    'en',
    new Set(),
    true,
    'test',
    '2027-01-08',
  );
it('returns personal, allowlisted projections for all periods and birth-time precision', async () => {
  const a = await home(0, 'today'),
    r = await home(1, 'today'),
    dev = await home(4, 'today');
  expect([a.feed?.headline, a.feed?.times, a.feed?.panchang]).not.toEqual([
    r.feed?.headline,
    r.feed?.times,
    r.feed?.panchang,
  ]);
  expect(dev.feed?.addBirthTime).toBeTruthy();
  expect(a.feed?.addBirthTime).toBeUndefined();
  const antar = a.feed?.life?.periods.find((p) => p.level === 'antar');
  expect(Date.parse(antar!.start!)).toBeLessThan(Date.parse(a.instantUtc));
  expect(Date.parse(antar!.end!)).toBeGreaterThan(Date.parse(a.instantUtc));
  const midnight = await buildHome(
    profile(0),
    'today',
    'en',
    new Set(),
    false,
    'development',
    null,
    new Date('2027-01-07T19:15:00Z'),
  );
  expect(midnight.localDate).toBe('2027-01-08');
  const week = await home(0, 'week'),
    month = await home(0, 'month');
  expect(week.feed?.strip).toHaveLength(7);
  expect(week.feed?.strip[0].date).toBe(week.start);
  expect(month.start).toBe('2027-01-01');
  for (const dto of [a, r, dev, week, month]) {
    expect(dto.feed?.areas.map((a) => a.area).sort()).toEqual([
      'career',
      'love-marriage',
      'money',
    ]);
    expect(dto.feed?.panchang.tithi.name).toBeTruthy();
    expect(
      calendarDate({ instantUtc: dto.instantUtc, timeZone: dto.timeZone }),
    ).toBe(dto.localDate);
    expect(JSON.stringify(dto)).not.toMatch(
      /"(?:admin|evidence|ruleIds?|score|convention|activityWord|halfCards|detailBody)"|vedic\.(?:transits|yogas|dashas)|2026-12-03|9:40 AM|\b(?:doom|curse|danger)\b/i,
    );
  }
  await expect(
    buildHome(
      profile(0),
      'today',
      'en',
      new Set(),
      true,
      'production',
      '2027-01-08',
    ),
  ).rejects.toMatchObject({ status: 400 });
  const noApprovals = await buildHome(
    profile(0),
    'today',
    'en',
    new Set(),
    true,
    'development',
    null,
    new Date(a.instantUtc),
  );
  expect(noApprovals.feed?.areas.every((row) => row.text === null)).toBe(true);
  expect(noApprovals.feed?.life?.user_text).toEqual([]);
}, 120000);

it.each(['en', 'kn', 'hi'] as const)(
  'returns separate Maha and Antar themes in %s without display dates',
  async (locale) => {
    const dto = await buildHome(
      profile(0),
      'today',
      locale,
      new Set(),
      true,
      'test',
      '2027-01-08',
    );
    const themes = dto.feed?.life?.user_text;
    const expected = {
      en: [
        'You may be looking for guidance on a larger question.',
        'You can make room for changing needs at home.',
      ],
      kn: [
        'ದೊಡ್ಡ ಪ್ರಶ್ನೆಯೊಂದಕ್ಕೆ ಮಾರ್ಗದರ್ಶನ ಹುಡುಕುತ್ತಿರಬಹುದು.',
        'ಮನೆಯ ಬದಲಾಗುವ ಅಗತ್ಯಗಳಿಗೆ ಅವಕಾಶ ನೀಡಬಹುದು.',
      ],
      hi: [
        'आप किसी बड़े सवाल पर मार्गदर्शन तलाश सकते हैं।',
        'आप घर की बदलती ज़रूरतों के लिए जगह बना सकते हैं।',
      ],
    };
    expect(themes).toEqual(expected[locale]);
    expect(
      dto.feed?.life?.periods.find((p) => p.level === 'antar')?.end,
    ).toMatch(/^2028-02-17/);
  },
);

it.each(['en', 'kn', 'hi'] as const)(
  'grounds each area in localized Vedic readings and derives its own tone (%s)',
  async (locale) => {
    const { homeSentences } = await import('@bhava360/interpretation');
    const { reading, message, label, glossaryTerm } = await import(
      '../../../../packages/interpretation/src/period-copy'
    );
    const { rules } = await import(
      '../../../../packages/interpretation/src/signal-catalogue'
    );
    const expected = [
      ['Supportive', 'Supportive', 'Take care'],
      ['Supportive', 'Supportive', 'Supportive'],
      ['Steady', 'Steady', 'Take care'],
    ];
    const composer = 'modules/home/composer.yaml#messages/';
    const copy = 'modules/home/copy.yaml#messages/';
    const noun = (key: string) =>
      message(
        copy +
          (locale === 'hi' && key === 'money'
            ? 'home-money-postposition'
            : 'area-noun-' + key),
        locale,
      );
    const planet = (key: string) =>
      label(
        'modules/home/composer.yaml#planet-forms/' + key + '/nominative',
        locale,
      ) ?? glossaryTerm(key, locale)!;
    const contacts = [
      ['home-chapter-contact', 'mars', 'jupiter', 'love-marriage'],
      ['home-chapter-contact', 'ketu', 'mercury', 'money'],
      ['home-natal-contact', 'jupiter', 'mars', 'money'],
    ];
    const signatures = new Set<string>();
    for (const [n, i] of [0, 1, 3].entries()) {
      const dto = await buildHome(
        profile(i),
        'today',
        locale,
        new Set(),
        true,
        'test',
        '2027-01-08',
      );
      const feed = dto.feed!;
      expect(feed.areas.map((a) => a.tone)).toEqual(expected[n]);
      expect(
        new Set(feed.areas.map((a) => a.text)).size,
      ).toBeGreaterThanOrEqual(2);
      signatures.add(JSON.stringify(feed.areas.map((a) => a.text)));
      const paragraph = homeSentences(feed.reading!, locale);
      expect(paragraph.length).toBeGreaterThanOrEqual(2);
      expect(paragraph.length).toBeLessThanOrEqual(4);
      const [contact, mover, target, area] = contacts[n];
      const contactLine = message(composer + contact, locale)
        .replace('{mover}', planet(mover))
        .replace('{target}', planet(target))
        .replace('{area}', noun(area));
      expect(feed.reading).toContain(contactLine);
      expect(feed.why).toBe(
        message(composer + 'home-area-why', locale)
          .replace('{movers}', planet(mover))
          .replace('{area}', noun(area)),
      );
      const transitLines = Object.keys(rules)
        .filter((id) => id.startsWith('vedic.transits.'))
        .flatMap((id) =>
          homeSentences(reading('vedic', id, locale) ?? '', locale),
        );
      if (paragraph.length > 2)
        expect(transitLines).toContain(paragraph.at(-1));
      if (i === 0)
        expect(feed.reading).toContain(
          message(copy + 'over-natal-graha-named', locale)
            .replace('{planet}', planet('rahu'))
            .replace('{area}', noun('travel-relocation')),
        );
      else {
        const activity = i === 1 ? 'good-family-visit' : 'easy-travel';
        expect(
          [1, 2, 3].map((v) => message(copy + activity + '-' + v, locale)),
        ).toContain(paragraph[0]);
      }
      for (const row of feed.areas) {
        const grounded = new Set(
          Object.entries(rules)
            .filter(
              ([id, r]) =>
                /^vedic\.(?:transits|planets-in-houses|house-lords|dashas-vimshottari)\./.test(
                  id,
                ) &&
                !id.endsWith('-watch') &&
                r.rule.life_areas.includes(row.area),
            )
            .flatMap(([id]) =>
              homeSentences(reading('vedic', id, locale) ?? '', locale),
            ),
        );
        const sentences = homeSentences(row.text!, locale);
        expect(sentences.length).toBeGreaterThanOrEqual(2);
        expect(sentences.length).toBeLessThanOrEqual(3);
        for (const sentence of sentences)
          expect(grounded.has(sentence), sentence).toBe(true);
        expect(row.why).not.toBe(feed.why);
        expect(row.aiLine).toBeNull();
      }
      expect(JSON.stringify(feed)).not.toMatch(
        /\bhouse\s*\d|\b\d+(?:st|nd|rd|th) house|vedic\.|\b(?:score|doom|curse|gemstone|exalted|debilitated|paid remedy)\b|%|प्रतिशत|ಶೇಕಡಾ/iu,
      );
    }
    expect(signatures.size).toBe(3);
  },
  120000,
);

it.each(['en', 'kn', 'hi'] as const)(
  'uses one headline sentence, unique visible prose and distinct contact bodies (%s)',
  async (locale) => {
    const { homeSentences } = await import('@bhava360/interpretation');
    const { label, glossaryTerm, message } = await import(
      '../../../../packages/interpretation/src/period-copy'
    );
    const bodies = [
      'sun',
      'moon',
      'mercury',
      'venus',
      'mars',
      'jupiter',
      'saturn',
      'rahu',
      'ketu',
    ];
    const repeated = bodies.flatMap((body) => {
      const name =
        label(
          'modules/home/composer.yaml#planet-forms/' + body + '/nominative',
          locale,
        ) ?? glossaryTerm(body, locale)!;
      return [
        'home-chapter-contact',
        'home-natal-contact',
        'home-anchor-headline',
      ].map((key) =>
        message('modules/home/composer.yaml#messages/' + key, locale)
          .replace('{mover}', name)
          .replace('{target}', name)
          .split('{area}'),
      );
    });
    for (const [index, period] of [
      [0, 'today'],
      [1, 'today'],
      [3, 'today'],
      [0, 'week'],
      [0, 'month'],
    ] as const) {
      const { feed } = await buildHome(
        profile(index),
        period,
        locale,
        new Set(),
        true,
        'test',
        '2027-01-08',
      );
      const f = feed!;
      expect(homeSentences(f.headline, locale)).toHaveLength(1);
      const lines = [
        f.headline,
        f.reading,
        f.why,
        ...f.areas.flatMap((a) => [a.text, a.why]),
        ...(f.life?.user_text ?? []),
        f.times.best?.text,
        ...f.times.avoid.map((a) => a.text),
        f.times.noWindow,
        f.addBirthTime,
        f.panchang.context,
        ...(period === 'week' ? [f.bestDaysLine, f.goGentlyDay?.text] : []),
        ...(period === 'today'
          ? f.ahead
          : period === 'month'
            ? f.highlights
            : []
        ).map((h) => h.text),
      ].flatMap((t) => homeSentences(t ?? '', locale));
      expect(lines.filter((line, i) => lines.indexOf(line) !== i)).toEqual([]);
      for (const line of lines)
        expect(
          repeated.some(([a, b]) => line.startsWith(a) && line.endsWith(b)),
        ).toBe(false);
      expect(lines.join(' ')).not.toMatch(/पैसा (?:की|के)|With Sun ruling/);
      if (locale === 'en')
        expect(f.panchang.context).toMatch(/^With the Sun ruling/);
    }
  },
  120000,
);
