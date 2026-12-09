import { expect, it } from 'vitest';
import {
  createNumerologyEngine,
  numerology,
  previewNumerologyName,
  projectNumerology,
  type NumerologyInput,
} from '../../packages/engine-numerology/src';
import ref from './numerology.json';

const calc = (input: NumerologyInput) => numerology.computeFacts(input).admin;
const base = {
  birthDate: ref.charts[0].birthDate,
  targetDate: ref.targetDate,
  confirmedLatin: 'Asha',
};
it.each(ref.charts)(
  'matches every scalar, grid count and Kua convention for $name',
  (chart) => {
    const input = {
      confirmedLatin: chart.name,
      birthDate: chart.birthDate,
      targetDate: ref.targetDate,
    };
    for (const system of ['pythagorean', 'chaldean', 'ank-jyotish'] as const) {
      const result = calc({ ...input, system });
      expect(
        Object.fromEntries(
          Object.entries(result.metrics).map(([key, m]) => [key, m.value]),
        ),
      ).toEqual(chart.metrics[system]);
      for (const m of Object.values(result.metrics)) {
        expect(m.system).toBe(system);
        expect(m.convention).toEqual(result.convention);
      }
    }
    expect(
      calc({ ...input, system: 'lo-shu' }).grid!.cells.map((r) =>
        r.map((c) => c.count),
      ),
    ).toEqual(chart.grid);
    for (const convention of ['male-convention', 'female-convention'] as const)
      expect(
        calc({ ...input, system: 'kua', kua: { optIn: true, convention } })
          .metrics.kua.value,
      ).toBe(chart.kua[convention]);
  },
);
it('uses market defaults and explicit school selection independently of preview language', () => {
  expect(numerology.featureFlag).toBe('engine.numerology');
  expect(calc({ ...base, region: 'IN' }).system).toBe('chaldean');
  expect(calc({ ...base, region: 'India', system: 'ank-jyotish' }).system).toBe(
    'ank-jyotish',
  );
  expect(calc({ ...base, region: 'GB', previewScript: 'hi' }).system).toBe(
    'pythagorean',
  );
  expect(() => calc({ ...base, system: 'other' as never })).toThrow();
});
it('retains all master stops including intermediate results and an admin-only Life Path variant', () => {
  const r = calc({ birthDate: '1999-11-29' });
  expect(r.stages).toMatchObject({
    'life-path-month': [11],
    'life-path-day': [29, 11],
    'life-path-year': [1999, 28, 10, 1],
    'life-path-final': [23, 5],
  });
  for (const n of [11, 22, 33])
    expect(
      calc({ confirmedLatin: 'A'.repeat(n) }).metrics.expression.chain,
    ).toEqual([n]);
  expect(
    calc({ confirmedLatin: 'A'.repeat(119) }).metrics.expression.chain,
  ).toEqual([119, 11]);
  const input = {
    birthDate: '2000-11-09',
    lifePathMethod: 'full-digit-sum' as const,
  };
  const alt = createNumerologyEngine('admin').computeFacts(input);
  expect(calc({ birthDate: input.birthDate }).metrics['life-path'].value).toBe(
    22,
  );
  expect(alt.admin.metrics['life-path'].value).toBe(4);
  expect(alt.admin.stages['life-path-month']).toBeUndefined();
  expect(() => calc(input)).toThrow();
  expect(
    projectNumerology(
      alt,
      'en',
      new Set(alt.admin.metrics['life-path'].ruleIds),
    ),
  ).toBeNull();
});
it('records every eligible debt stage, including intermediate reductions; cycles and maturity stay outside', () => {
  for (const n of [13, 14, 16, 19]) {
    const r = calc({
      birthDate: '2000-01-' + n,
      confirmedLatin: 'A'.repeat(n),
      targetDate: ref.targetDate,
    });
    for (const stage of [
      'birthday',
      'life-path-day',
      'expression',
      'soul-urge',
    ])
      expect(r.debt).toContainEqual({ stage, index: 0, value: n });
    expect(
      r.debt.every(
        (h) => !h.stage.startsWith('personal-') && h.stage !== 'maturity',
      ),
    ).toBe(true);
    const approved = new Set(['numerology.pythagorean.karmic-debt-' + n]);
    expect(
      projectNumerology({ admin: r }, 'en', approved)?.user_text,
    ).toHaveLength(1);
  }
  expect(calc({ confirmedLatin: 'A'.repeat(94) }).debt).toContainEqual({
    stage: 'expression',
    index: 1,
    value: 13,
  });
});
it('selects Chaldean compounds at the original total only and keeps source equivalents distinct', () => {
  for (const total of [9, 10, 11, 33, 52, 53, 109]) {
    const m = calc({ system: 'chaldean', confirmedLatin: 'A'.repeat(total) })
      .metrics.expression;
    expect(m.compound).toBe(total >= 10 && total <= 52 ? total : null);
    expect(m.sourceEquivalent).toBe(
      ({ 33: 24, 52: 43 } as Record<number, number>)[total] ?? null,
    );
    expect(m.value).toBeLessThanOrEqual(9);
    expect(m.ruleIds.some((id) => id.includes('compound-'))).toBe(
      total >= 10 && total <= 52,
    );
  }
  expect(
    calc({ system: 'chaldean', confirmedLatin: 'AIJQY FP' }).partitions
      .expression.weights,
  ).toEqual([1, 1, 1, 1, 1, 8, 8]);
});
it('rejects unsupported spelling before case folding and withholds empty partitions and absent inputs', () => {
  for (const confirmedLatin of [
    '',
    "' - .",
    '१',
    'A1',
    'ß',
    'ā',
    'é',
    'A@',
    'ಅ',
    'A😀',
  ])
    expect(() => calc({ confirmedLatin })).toThrow();
  const r = calc({ confirmedLatin: ' aS.h-a’\tY ' });
  expect(r.normalizedSpelling).toBe('ASHAY');
  expect(r.partitions.personality.letters).toBe('SHY');
  expect(calc({ confirmedLatin: 'Y' }).metrics['soul-urge'].value).toBeNull();
  expect(calc({ confirmedLatin: 'AE' }).metrics.personality.value).toBeNull();
  expect(r.metrics.maturity.value).toBeNull();
  expect(
    calc({ birthDate: base.birthDate }).metrics.expression.value,
  ).toBeNull();
  expect(
    calc({ birthDate: base.birthDate }).metrics['personal-year'].value,
  ).toBeNull();
});
it('produces unconfirmed orthographic previews with nukta, dependent vowels, virama and joiners', () => {
  for (const [source, script, spelling] of [
    ['आशा', 'hi', 'AASHAA'],
    ['ಆಶಾ', 'kn', 'AASHAA'],
    ['क़', 'hi', 'QA'],
    ['ಕ್‍ಷ', 'kn', 'KSHA'],
    ['देव', 'hi', 'DEEVA'],
  ] as const)
    expect(previewNumerologyName(source, script)).toMatchObject({
      spelling,
      requiresConfirmation: true,
    });
  for (const s of ['ಕश', 'ค', 'ि', 'क१', 'क‍', 'क़़'])
    expect(() => previewNumerologyName(s, 'hi')).toThrow();
  const r = calc({ ...base, confirmedLatin: 'Dev', previewScript: 'hi' });
  expect(r.partitions.expression.letters).toBe('DEV');
  expect(r.convention.transliterationScheme).toBe(
    'bhava360-orthographic-latin-v1',
  );
});
it('validates Gregorian dates and changes cycles at January first without a time zone', () => {
  const leap = { birthDate: '2000-02-29' };
  for (const date of [
    '1900-02-29',
    '2023-02-29',
    '2000-13-01',
    '2026-1-2',
    '2000-02-29T00:00Z',
    '0000-01-01',
    '',
  ]) {
    expect(() => calc({ birthDate: date })).toThrow();
    expect(() => calc({ targetDate: date })).toThrow();
  }
  const last = calc({ ...leap, targetDate: '2025-12-31' }),
    next = calc({ ...leap, targetDate: '2026-01-01' });
  expect(last.metrics['personal-year'].chain).toEqual([22]);
  expect(next.metrics['personal-year'].chain).toEqual([14, 5]);
  expect(next.metrics['personal-month'].value).toBe(6);
  expect(next.metrics['personal-day'].value).toBe(7);
});
it('keeps Lo Shu overlays separate and requires a volunteered convention within the Kua centuries', () => {
  const input = { birthDate: '2000-02-29', system: 'lo-shu' as const };
  const plain = calc(input).grid!,
    overlay = calc({
      ...input,
      loShuOverlays: ['moolank', 'bhagyank', 'kua'],
    }).grid!;
  expect(overlay.cells).toEqual(plain.cells);
  expect(overlay.cells.flat().find((c) => c.digit === 2)?.count).toBe(3);
  expect(overlay.overlays).toEqual([
    { label: 'moolank', value: 2 },
    { label: 'bhagyank', value: 6 },
    { label: 'kua', value: null },
  ]);
  expect(Object.keys(plain).sort()).toEqual(['cells', 'fill', 'overlays']);
  const kua = (
    y: number,
    optIn: boolean,
    convention?: 'male-convention' | 'female-convention',
  ) =>
    calc({ system: 'kua', birthDate: y + '-01-01', kua: { optIn, convention } })
      .metrics.kua.value;
  expect(kua(1992, false, 'male-convention')).toBeNull();
  expect(kua(1992, true)).toBeNull();
  expect(kua(1899, true, 'male-convention')).toBeNull();
  expect(kua(2100, true, 'female-convention')).toBeNull();
  expect(kua(1900, true, 'female-convention')).toBe(8);
  expect(kua(2099, true, 'male-convention')).toBe(9);
  expect(kua(1995, true, 'male-convention')).toBe(2);
  expect(kua(2000, true, 'female-convention')).toBe(6);
});
it('exposes only approved text and the localized tone in each required language', () => {
  const result = numerology.computeFacts(base);
  expect(projectNumerology(result, 'en', new Set())).toBeNull();
  const ids = new Set(result.admin.metrics.expression.ruleIds);
  const words = new Set<string>();
  for (const lang of ['en', 'kn', 'hi'] as const) {
    const p = projectNumerology(result, lang, ids)!;
    expect(Object.keys(p).sort()).toEqual(['localized_tone', 'user_text']);
    expect(p.localized_tone).toBeTruthy();
    expect(p.user_text.length).toBeGreaterThan(0);
    expect(p.user_text.join(' ')).not.toMatch(/[\p{N}%]/u);
    words.add(p.user_text.join(' '));
  }
  expect(words.size).toBe(3);
});
it('binds each alphabet weight and Ank ruler to its own school', () => {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const py = calc({ system: 'pythagorean', confirmedLatin: letters }),
    ch = calc({ system: 'chaldean', confirmedLatin: letters });
  expect(py.partitions.expression.weights).toEqual(
    [...letters].map((_, i) => 1 + (i % 9)),
  );
  expect(ch.partitions.expression.weights).toEqual([
    1, 2, 3, 4, 5, 8, 3, 5, 1, 1, 2, 3, 4, 5, 7, 8, 1, 2, 3, 4, 6, 6, 6, 5, 1,
    7,
  ]);
  const rulers = [
    'sun',
    'moon',
    'jupiter',
    'rahu',
    'mercury',
    'venus',
    'ketu',
    'saturn',
    'mars',
  ];
  for (let i = 0; i < 9; i++) {
    const m = calc({ system: 'ank-jyotish', birthDate: '2000-01-0' + (i + 1) })
      .metrics.moolank;
    expect(m.value).toBe(i + 1);
    expect(m.ruler).toBe(rulers[i]);
  }
  const grid = calc({
    ...base,
    system: 'lo-shu',
    kua: { optIn: true, convention: 'male-convention' },
  }).grid!;
  expect(grid.overlays).toEqual([{ label: 'kua', value: 1 }]);
});

it.each([
  ['1999-01-20', '2006-01-01', 'personal-year', 11],
  ['1999-01-20', '2026-11-23', 'personal-day', 11],
  ['1985-08-03', '2009-11-01', 'personal-month', 33],
] as const)(
  'binds the Pythagorean %s / %s %s reading',
  (birthDate, targetDate, key, value) => {
    const prefix = 'numerology.pythagorean.';
    expect(
      calc({ system: 'pythagorean', birthDate, targetDate }).metrics[key]
        .ruleIds,
    ).toEqual([
      prefix + key,
      prefix + key + '-' + value,
      prefix + (value > 9 ? 'master-' : 'root-') + value,
    ]);
    for (const system of ['ank-jyotish', 'chaldean'] as const) {
      const metric = calc({ system, birthDate, targetDate }).metrics[key];
      expect(metric.ruleIds).not.toContain(
        'numerology.' + system + '.' + key + '-' + metric.value,
      );
    }
  },
);
