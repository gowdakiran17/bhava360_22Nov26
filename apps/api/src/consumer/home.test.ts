import { expect, it } from 'vitest';
import { buildHome } from './home';
import { profiles } from '../../../../tests/period/fixtures';
import { calendarDate, resolveBirth } from '@bhava360/core';
import { catalogue } from '@bhava360/i18n';
const profile = (index: number) => ({
  ...profiles[index],
  ...(index === 0 && {
    birthInstantUtc: resolveBirth('1999-01-20', '14:00', 'Asia/Kolkata'),
    latitude: 12.9716,
    longitude: 77.5946,
  }),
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
  expect(month.feed?.month?.days).toHaveLength(31);
  expect(month.feed?.month?.days.every(day => day.tone)).toBe(true);
  expect(a.feed?.ahead.every(day => day.date > a.localDate && day.tone)).toBe(true);
  expect(a.feed?.ahead.map(day => day.tone)).not.toEqual(r.feed?.ahead.map(day => day.tone));
  expect(a.feed?.times.good.every(window => window.startUtc < window.endUtc)).toBe(true);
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
        'You can choose a manageable first step.',
        'You can discuss a new initiative with a business partner.',
      ],
      kn: [
        'ದೊಡ್ಡ ಪ್ರಶ್ನೆಯೊಂದಕ್ಕೆ ಮಾರ್ಗದರ್ಶನ ಹುಡುಕುತ್ತಿರಬಹುದು.',
        'ನಿಭಾಯಿಸಬಹುದಾದ ಮೊದಲ ಹೆಜ್ಜೆಯನ್ನು ಆಯ್ಕೆ ಮಾಡಬಹುದು.',
        'ಪಾಲುದಾರರೊಂದಿಗೆ ಹೊಸ ಪ್ರಯತ್ನದ ಬಗ್ಗೆ ಮಾತನಾಡಬಹುದು.',
      ],
      hi: [
        'आप किसी बड़े सवाल पर मार्गदर्शन तलाश सकते हैं।',
        'आप शुरुआत के लिए कोई ऐसा कदम चुन सकते हैं जो सहज लगे।',
        'साझेदार के साथ नई पहल पर बात कर सकते हैं।',
      ],
    };
    expect(themes).toEqual(expected[locale]);
    expect(
      dto.feed?.life?.periods.find((p) => p.level === 'antar')?.end,
    ).toMatch(/^2027-09-04/);
  },
);

it.each(['en', 'kn', 'hi'] as const)(
  'grounds each area in localized Vedic readings and derives its own tone (%s)',
  async (locale) => {
    const { homeSentences } = await import('@bhava360/interpretation');
    const { reading, message } = await import(
      '../../../../packages/interpretation/src/period-copy'
    );
    const { rules } = await import(
      '../../../../packages/interpretation/src/signal-catalogue'
    );
    const expected = [
      ['Steady', 'Take care', 'Supportive'],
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
      expect(paragraph.length).toBeGreaterThanOrEqual(1);
      expect(paragraph.length).toBeLessThanOrEqual(3);
      expect(feed.why).not.toBe(paragraph[0]);
      expect(feed.why ?? '').not.toContain(message(composer + 'home-area-why-plain', locale).split('{area}')[0]);
      if (i === 0)
        expect(paragraph[0]).toBe(
          message(composer + 'home-anchor-headline-plain', locale)
            .replace('{area}', noun('learning')),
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
        if (row.why) {
          expect(grounded.has(row.why), row.why).toBe(true);
          expect(sentences).not.toContain(row.why);
        }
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
  'keeps technical reasoning out of Asha’s Home JSON and avoids duplicate prose (%s)',
  async (locale) => {
    const { homeSentences } = await import('@bhava360/interpretation');
    const { label, glossaryTerm } = await import(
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
    const spellings = bodies.flatMap((body) => [
      body,
      ...(['en', 'kn', 'hi'] as const).flatMap((language) => [
        glossaryTerm(body, language),
        label('modules/home/composer.yaml#planet-forms/' + body + '/nominative', language),
        label('modules/home/composer.yaml#planet-forms/' + body + '/genitive', language),
      ]),
    ]);
    const planetNames = new RegExp(
      '(?<![\\p{L}\\p{M}])(?:' +
        spellings.flatMap((name) => name ? [name.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')] : [])
          .join('|') + ')(?![\\p{L}\\p{M}])',
      'iu',
    );
    for (const [index, period] of [
      [0, 'today'],
      [1, 'today'],
      [3, 'today'],
      [0, 'week'],
      [0, 'month'],
    ] as const) {
      const dto = await buildHome(
        profile(index),
        period,
        locale,
        new Set(),
        true,
        'test',
        '2027-01-08',
      );
      const f = dto.feed!;
      const { dasha, jupiter, saturn, askSuggestions, ...readingFeed } = f;
      const json = JSON.stringify(readingFeed).normalize('NFC');
      expect(json).not.toMatch(planetNames);
      expect(json).not.toMatch(/\b(?:transits?|chapter ruler|sign of your|birth placement)\b|ಸಂಚಾರ|ರಾಶಿ|ಅಧಿಪತಿ|गोचर|स्वामी|जन्म[ -]कुंडली/iu);
      expect(homeSentences(f.headline, locale)).toHaveLength(1);
      const lines = [
        f.headline,
        f.reading,
        ...f.detail,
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
      expect(lines.join(' ')).not.toMatch(/पैसा (?:की|के)/u);
      if (index === 0 && period === 'today') expect(f.panchang.context).toBeTruthy();
    }
  },
  120000,
);

it.each([['en', 'Shobhana'], ['kn', 'ಶೋಭನ'], ['hi', 'शोभन']] as const)(
  'projects the same calendar yoga on Home and Panchang in %s',
  async (locale, yoga) => {
    const now = new Date('2026-12-05T19:19:00Z');
    const dto = await buildHome(profile(0), 'today', locale, new Set(), true, 'test', null, now);
    expect(dto.feed?.panchang.yoga.name).toBe(yoga);
  },
);

it('returns profile-specific timing and safe day segments for Home v13', async () => {
  const { permitsPersonalTiming } = await import('./home-today');
  const profilesForHome = await Promise.all([0, 1, 2, 3, 4].map(index =>
    buildHome({ ...profile(index), id: String(9000000001 + index) }, 'today', 'en', new Set(), true,
      'test', null, new Date('2026-12-07T04:40:00Z'))));
  const [asha, , meera, kabir, dev] = profilesForHome.map(dto => dto.feed!);
  expect(asha.nextStartDay).toBeTruthy();
  expect(meera.nextStartDay).toBeTruthy();
  expect(asha.nextStartDay?.startUtc).not.toBe(meera.nextStartDay?.startUtc);
  // Both natal Moons are in Aquarius. The same Moon transit applies to each.
  expect(asha.nextGoGently).toEqual(meera.nextGoGently);
  expect(asha.nextGoGently?.startUtc).not.toBe(kabir.nextGoGently?.startUtc);
  expect(dev.dasha).toBeNull();
  expect(dev.nextStartDay?.personal).toBe(false);
  expect(dev.saturn?.available).toBe(true);
  expect(dev.jupiter?.direction).toBeTruthy();
  expect(dev.nextGoGently).toBeTruthy();
  expect(dev.today?.segments.every(segment => segment.taraDirection === null)).toBe(true);
  expect(dev.today?.segments.some(segment => segment.chandraDirection !== null)).toBe(true);
  expect(new Set(profilesForHome.map(dto => dto.feed?.verdict)).size).toBe(5);
  for (const { feed } of profilesForHome) {
    const segments = feed!.today!.segments;
    expect(segments.length).toBeGreaterThan(0);
    for (const segment of segments) expect(Object.keys(segment).sort()).toEqual(
      ['chandraDirection', 'chandrashtama', 'endUtc', 'startUtc', 'taraDirection']);
    const { best, good } = feed!.times;
    expect([...good, ...(best ? [best] : [])].every(window => permitsPersonalTiming(window, segments))).toBe(true);
    expect(JSON.stringify(feed)).not.toMatch(/\b(?:doomed|guaranteed|destined|danger|curse|gemstones?|paid remed(?:y|ies))\b|\b(?:tara|house)\s*\d+|\b\d+(?:st|nd|rd|th) house\b/i);
  }
}, 180000);

it('validates Home v14 areas and focus topics without relying on persisted preferences', async () => {
  const { parseHomeInterests } = await import('./home-life-areas');
  const parse = (value: string) => parseHomeInterests(new URLSearchParams(value));
  expect(parse('period=today')).toBeUndefined();
  expect(parse('areas=work,family&topics=Interview&area=family')).toEqual({
    areas: ['work', 'family'], topics: ['Interview'], area: 'family',
  });
  for (const invalid of ['areas=unknown', 'areas=work,work', 'areas=work&topics=Deals', 'areas=work&area=tough', 'areas=work&areas=family']) {
    expect(() => parse(invalid)).toThrow();
  }
});

it('composes different Home v14 areas using the same synthetic chart and releases reviewed practices', async () => {
  const now = new Date('2026-12-07T03:10:00Z');
  const [work, business, family, tough, production] = await Promise.all(
    (['work', 'business', 'family', 'tough', 'work'] as const).map((area, index) =>
      buildHome(profile(0), 'today', 'en', new Set(), true, index === 4 ? 'production' : 'test', null,
        now, undefined, { areas: [area], topics: [], area })),
  );
  for (const dto of [work, business, family, tough]) {
    expect(dto.feed?.lifeArea?.practices).toHaveLength(5);
    expect(dto.feed?.lifeArea?.practices[1]?.title).toContain('11');
    expect(dto.feed?.lifeArea?.prompts).toHaveLength(3);
    expect(dto.feed?.lifeArea?.choghadiya).toHaveLength(8);
    expect(dto.feed?.lifeArea?.direction).toBe('east');
    expect(dto.feed?.lifeArea?.windows.some(w => dto.feed?.times.vishti?.some(v =>
      Date.parse(v.startUtc) < Date.parse(w.endUtc) && Date.parse(w.startUtc) < Date.parse(v.endUtc)))).toBe(false);
  }
  expect(work.feed?.lifeArea?.headline).not.toEqual(business.feed?.lifeArea?.headline);
  expect(business.feed?.lifeArea?.actions).not.toEqual(tough.feed?.lifeArea?.actions);
  expect(family.feed?.lifeArea?.practices[0]).not.toEqual(work.feed?.lifeArea?.practices[0]);
  expect(production.feed?.lifeArea?.headline).toBe(work.feed?.lifeArea?.headline);
  expect(production.feed?.lifeArea?.practices).toEqual(work.feed?.lifeArea?.practices);
}, 180000);

it('gives Dev only general timing and checks the Moon at both ends of the birth date', async () => {
  const now = new Date('2026-12-07T03:10:00Z');
  const choice = { areas: ['work'], topics: [], area: 'work' } as const;
  const dev = await buildHome(profile(4), 'today', 'en', new Set(), true, 'test', null, now, undefined,
    { ...choice, areas: [...choice.areas], topics: [], child: true });
  expect(dev.feed?.lifeArea?.nextStartDay?.personal).toBe(false);
  expect(dev.feed?.lifeArea?.moonUncertain).toBe(false);
  expect(dev.feed?.lifeArea?.windows.every(row => row.tone === 'Steady')).toBe(true);
  expect(dev.feed?.lifeArea?.practices[1]?.title).toContain('5');
  expect(dev.feed?.dasha).toBeNull();
  expect(dev.feed?.times.best).toBeUndefined();
  expect(dev.feed?.aiLine ?? null).toBeNull();
}, 180000);

it('phrases each selected Home area from its own source and returns no AI line without a provider', async () => {
  const now = new Date('2026-12-07T03:10:00Z');
  const port = {
    phrase: async (input: string) => ({ text: JSON.parse(input).sentences[0], attribution: '✦ AI' as const }),
  };
  const areas = ['work', 'business', 'family', 'tough', 'love', 'study', 'money', 'health'] as const;
  const choice = { areas: [...areas], topics: [] };
  const result = await Promise.all(areas.map(async area => (
    await buildHome(profile(0), 'today', 'en', new Set(), true, 'test', null, now, port, { ...choice, area })
  ).feed?.lifeArea));
  expect(result.map(row => row?.area)).toEqual(areas);
  expect(result.every(row => !!row?.aiLine)).toBe(true);
  expect(new Set(result.map(row => row?.aiLine)).size).toBe(areas.length);

  const offline = await buildHome(profile(0), 'today', 'en', new Set(), true, 'test', null, now, undefined,
    { ...choice, area: 'family' });
  expect(offline.feed?.lifeArea?.aiLine).toBeNull();
  expect(offline.feed?.lifeArea?.prompts.slice(0, 2)).toEqual([
    'When can we plan marriage talks?', 'How can I support a child before exams?',
  ]);
}, 180000);

it('projects area-specific AI copy for all five synthetic profiles', async () => {
  const now = new Date('2026-12-07T03:10:00Z');
  const fixtures = [
    { name: 'Asha', area: 'work', label: 'Work', line: 'You may share a brief work update.' },
    { name: 'Ravi', area: 'business', label: 'Business', line: 'You can look over an open business deal before making a decision.' },
    { name: 'Meera', area: 'family', label: 'Family', line: 'A short family check-in can help you make plans together.' },
    { name: 'Kabir', area: 'tough', label: 'Tough', line: 'You can take small steps to make a delayed task easier to handle.' },
    { name: 'Dev', area: 'study', label: 'Study', line: 'You can begin studying by reviewing a familiar topic.' },
  ] as const;
  const c = catalogue('en');
  const port = {
    async phrase(input: string) {
      const { sentences } = JSON.parse(input);
      const fixture = fixtures.find(({ label }) => sentences[0] === c[`homeV14Ai${label}`]);
      if (!fixture) throw new Error('No synthetic phrasing for this input');
      return { text: fixture.line, attribution: '✦ AI' as const };
    },
  };

  for (const [index, { name, area, line }] of fixtures.entries()) {
    const result = await buildHome(profile(index), 'today', 'en', new Set(), true, 'test', null, now, port,
      { areas: [area], topics: [], area });
    expect(result.profileId).toBe(name);
    expect(result.feed?.lifeArea).toMatchObject({ area, aiLine: line });
  }

  const unavailable = await buildHome(profile(4), 'today', 'en', new Set(), true, 'test', null, now, {
    async phrase() { throw new Error('Synthetic provider failure'); },
  }, { areas: ['study'], topics: [], area: 'study' });
  expect(unavailable.feed?.lifeArea).toMatchObject({ area: 'study', aiLine: null });
}, 180000);

it('uses each family member’s own prediction and names the account’s child in suggested questions', async () => {
  const { planningDayAnchor } = await import('./planning-calendar');
  const { catalogue } = await import('@bhava360/i18n');
  const now = new Date('2026-12-07T03:10:00Z');
  const family = [{ ...profile(0), relation: 'self' }, { ...profile(2), relation: 'child' }, { ...profile(4), relation: 'sibling' }];
  for (const locale of ['en', 'kn', 'hi'] as const) {
    const c = catalogue(locale);
    const dto = await buildHome(profile(0), 'today', locale, new Set(), true, 'test', null, now, undefined,
      { areas: ['family'], topics: [], area: 'family', family });
    const notes = {
      Supportive: c.homeV14FamilyNoteSupportive, Steady: c.homeV14FamilyNoteSteady,
      'Take care': c.homeV14FamilyNoteCare,
    };
    expect(dto.feed?.lifeArea?.family).toEqual(await Promise.all(family.map(async person => {
      const { dayTone: tone } = await planningDayAnchor(person, '2026-12-07');
      return { id: person.id, name: person.name, relation: person.relation, tone,
        note: tone ? notes[tone] : c.homeV14FamilyNoteGeneral };
    })));
    expect(dto.feed?.lifeArea?.prompts.slice(0, 2)).toEqual([expect.stringContaining('Meera'), expect.stringContaining('Meera')]);
  }
}, 180000);

it('returns a Tough headline and five action details after all of today’s windows have ended', async () => {
  const now = new Date('2026-12-07T16:00:00Z');
  for (const environment of ['test', 'production']) {
    const dto = await buildHome(profile(0), 'today', 'en', new Set(), true, environment, null, now, undefined,
      { areas: ['tough'], topics: [], area: 'tough' });
    const life = dto.feed?.lifeArea;
    expect(life?.windows.every(window => Date.parse(window.endUtc) < now.getTime())).toBe(true);
    expect(life?.headline).toMatch(/may suit/);
    expect(life?.headlineUntil).toBeUndefined();
    expect(life?.tone).toBeUndefined();
    expect(life?.actions).toHaveLength(5);
    expect(life?.actions.every(action => action.detail && !action.detail.includes('Coming soon'))).toBe(true);
  }
}, 180000);

it('keeps the Work headline and major decision row aligned for a supportive window', async () => {
  const result = await buildHome(profile(0), 'today', 'en', new Set(), true, 'test', null,
    new Date('2026-12-09T07:00:00Z'), undefined, { areas: ['work'], topics: [], area: 'work' });
  const work = result.feed?.lifeArea;
  const decision = work?.actions.find(row => row.title === 'Resign, accept an offer, ask for a raise');
  expect(decision).toMatchObject({ tone: 'Supportive', detail: expect.any(String) });
  expect(work?.headline).toContain(decision!.detail);
  const headlineCard = [work?.headline, work?.hold].join(' ');
  expect(headlineCard).not.toMatch(/(?:resigning|signing an offer|asking for a raise).*another day/i);
}, 180000);

it.each(['money', 'love', 'study', 'health'] as const)('composes %s timing and actions for the Asha fixture in test and production', async area => {
  const now = new Date('2026-12-07T03:10:00Z');
  const options = { areas: [area], topics: [], area };
  const fixture = await buildHome(profile(0), 'today', 'en', new Set(), true, 'test', null, now, undefined, options);
  const life = fixture.feed?.lifeArea;
  expect(life?.headline).toMatch(/may fit .*\d/);
  expect(life?.headlineUntil).toBeTruthy();
  expect(life?.actions).toHaveLength(3);
  expect(life?.actions.every(action => /may|can/.test(action.detail))).toBe(true);
  expect(life?.askHint).toBeTruthy();
  expect(life?.practiceWhy).toBeTruthy();
  if (area === 'health') {
    expect(life?.practices[3]).toBeUndefined();
    expect(JSON.stringify(life?.actions)).toContain('doctor');
  }
  const release = await buildHome(profile(0), 'today', 'en', new Set(), true, 'production', null, now, undefined, options);
  expect(release.feed?.lifeArea?.headline).toBe(life?.headline);
  expect(release.feed?.lifeArea?.actions).toEqual(life?.actions);
  expect(release.feed?.lifeArea?.practiceWhy).toBe(life?.practiceWhy);
  expect(release.feed?.lifeArea?.askHint).toBe(life?.askHint);
}, 180000);

it('shows the Tuesday practice set without a Monday explanation', async () => {
  const area = 'work';
  const dto = await buildHome(profile(0), 'today', 'en', new Set(), true, 'test', null,
    new Date('2026-12-08T03:10:00Z'), undefined, { areas: [area], topics: [], area });
  expect(dto.feed?.lifeArea?.weekdayIndex).toBe(2);
  expect(dto.feed?.lifeArea?.practices.filter(Boolean)).toHaveLength(5);
  expect(dto.feed?.lifeArea?.practices[0]?.detail).toContain('Hanuman');
  expect(dto.feed?.lifeArea?.practiceWhy).toBeUndefined();
}, 180000);
