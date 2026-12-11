import {
  gregorianDay,
  type EngineModule,
  type ZonedClock,
} from '@bhava360/core';
import { catalogue, type Alphabet } from './catalogue';
import { latinLetters } from './names';
export { previewNumerologyName, UnsupportedNameCharacter } from './names';
export type System = Alphabet | 'ank-jyotish' | 'lo-shu' | 'kua';
type LifePath = 'components' | 'full-digit-sum';
type KuaConvention = 'male-convention' | 'female-convention';
export interface NumerologyInput {
  system?: System;
  region?: string;
  birthDate?: string;
  targetDate?: string;
  /** Explicitly accepted spelling, including when the user has edited a preview. */
  confirmedLatin?: string;
  previewScript?: 'hi' | 'kn';
  lifePathMethod?: LifePath;
  kua?: { optIn: boolean; convention?: KuaConvention };
  loShuOverlays?: readonly ('moolank' | 'bhagyank' | 'kua')[];
}
function digits(n: number) {
  return [...String(n)].reduce((sum, c) => sum + Number(c), 0);
}
function reduction(n: number, keep: readonly number[]) {
  const chain = [n];
  while (n >= 10 && !keep.includes(n)) {
    n = digits(n);
    chain.push(n);
  }
  return chain;
}
function kuaNumber(year: number | undefined, choice: NumerologyInput['kua']) {
  if (
    year === undefined ||
    year < 1900 ||
    year > 2099 ||
    choice?.optIn !== true ||
    !choice.convention ||
    !catalogue().kua.input_policy.allowed_calculation_inputs.includes(
      choice.convention,
    )
  )
    return null;
  const last = reduction(year % 100, []).at(-1)!;
  const male = choice.convention === 'male-convention',
    modern = year >= 2000;
  const n = male ? (modern ? 9 : 10) - last : (modern ? 6 : 5) + last;
  const root = reduction(n || 9, []).at(-1)!;
  return root === 5 ? (male ? 2 : 8) : root;
}
function loShuGrid(
  birth: ReturnType<typeof gregorianDay>,
  input: NumerologyInput,
) {
  const { layout, default_fill } = catalogue().grid;
  const counts = Array<number>(10).fill(0);
  for (const c of input.birthDate!)
    if (c >= '1' && c <= '9') counts[Number(c)]++;
  const selected = new Set(input.loShuOverlays);
  if (input.kua?.optIn === true) selected.add('kua');
  const overlays = [...selected].map((label) => {
    if (!['moolank', 'bhagyank', 'kua'].includes(label))
      throw new RangeError('Unknown grid overlay');
    const dateSum =
      digits(birth.year) + digits(birth.month) + digits(birth.day);
    const value =
      label === 'kua'
        ? kuaNumber(birth.year, input.kua)
        : reduction(label === 'moolank' ? birth.day : dateSum, []).at(-1)!;
    return { label, value };
  });
  return {
    fill: default_fill,
    cells: layout.map((row) =>
      row.map((digit) => ({ digit, count: counts[digit] })),
    ),
    overlays,
  };
}
function calculate(input: NumerologyInput, admin: boolean) {
  const kb = catalogue();
  const region = input.region?.trim().toLowerCase();
  const system =
    input.system ??
    (region === 'india' || region === 'in'
      ? kb.profiles.system_selection.India
      : kb.profiles.system_selection.other_default);
  if (
    !['pythagorean', 'chaldean', 'ank-jyotish', 'lo-shu', 'kua'].includes(
      system,
    )
  )
    throw new RangeError('Unknown numerology system');
  const alphabet =
    system === 'pythagorean' || system === 'chaldean' ? kb[system] : null;
  const method =
    system === 'pythagorean'
      ? (input.lifePathMethod ?? kb.pythagorean.life_path_methods.default)
      : system === 'chaldean'
        ? 'components'
        : null;
  if (
    input.lifePathMethod !== undefined &&
    (system !== 'pythagorean' ||
      !['components', 'full-digit-sum'].includes(input.lifePathMethod))
  )
    throw new RangeError('Invalid Life Path method');
  if (method === 'full-digit-sum' && !admin)
    throw new RangeError('Alternative Life Path requires admin access');
  const birth =
    input.birthDate === undefined ? null : gregorianDay(input.birthDate);
  const target =
    input.targetDate === undefined ? null : gregorianDay(input.targetDate);
  if (
    input.previewScript !== undefined &&
    !['hi', 'kn'].includes(input.previewScript)
  )
    throw new RangeError('Unknown preview script');
  const spelling =
    input.confirmedLatin === undefined
      ? null
      : latinLetters(input.confirmedLatin);
  const keep = alphabet?.preserve_at_each_reduction ?? [];
  const convention = {
    system,
    letterMap: alphabet ? system + '/calculation' : null,
    lifePathMethod: method,
    masterPolicy: [...keep],
    transliterationScheme:
      alphabet && spelling && input.previewScript
        ? kb.transliteration.scheme
        : null,
    calendar: 'gregorian',
    cycleBoundary: 'january-first',
  };
  const metrics: Record<
    string,
    {
      system: System;
      convention: typeof convention;
      value: number | null;
      chain: number[];
      compound: number | null;
      sourceEquivalent: number | null;
      ruler: string | null;
      ruleIds: string[];
    }
  > = {};
  const stages: Record<string, number[]> = {};
  const debt: { stage: string; index: number; value: number }[] = [];
  const reduce = (stage: string, n: number) => {
    const chain = reduction(n, keep);
    stages[stage] = chain;
    const policy = kb.pythagorean.debt_detection;
    if (system === 'pythagorean' && policy.eligible_stages.includes(stage)) {
      chain.slice(0, -1).forEach((value, index) => {
        if (policy.compounds.includes(value))
          debt.push({ stage, index, value });
      });
    }
    return chain.at(-1)!;
  };
  function metric(key: string, n: number | null, stage = key) {
    const value = n === null ? null : reduce(stage, n);
    const compound =
      system === 'chaldean' &&
      n !== null &&
      Object.hasOwn(kb.compounds.original_editorial_themes, n)
        ? n
        : null;
    const prefix = 'numerology.' + system + '.',
      ids: string[] = [];
    if (value !== null) {
      if (alphabet?.metrics[key]) ids.push(alphabet.metrics[key]);
      if (
        system === 'pythagorean' &&
        ['personal-year', 'personal-month', 'personal-day'].includes(key)
      ) {
        const specific = prefix + key + '-' + value;
        if (Object.hasOwn(kb.rules, specific)) ids.push(specific);
      }
      if (system === 'ank-jyotish' || alphabet)
        ids.push(prefix + (keep.includes(value) ? 'master-' : 'root-') + value);
      if (compound !== null) ids.push(prefix + 'compound-' + compound);
    }
    metrics[key] = {
      system,
      convention,
      value,
      chain: stages[stage] ?? [],
      compound,
      sourceEquivalent:
        compound === null
          ? null
          : (kb.compounds.source_equivalents[compound] ?? null),
      ruler:
        system === 'ank-jyotish' && value !== null
          ? kb.ank.mapping[value]
          : null,
      ruleIds: ids,
    };
    return value;
  }
  const partitions: Record<
    string,
    { letters: string; weights: number[]; total: number | null }
  > = {};
  const dateSum = birth
    ? digits(birth.year) + digits(birth.month) + digits(birth.day)
    : null;
  if (alphabet) {
    const weights = Object.fromEntries(
      Object.entries(alphabet.mapping).flatMap(([weight, letters]) =>
        [...letters].map((c) => [c, Number(weight)]),
      ),
    );
    for (const key of ['expression', 'soul-urge', 'personality']) {
      const letters = [...(spelling ?? '')]
        .filter(
          (c) =>
            key === 'expression' ||
            'AEIOU'.includes(c) === (key === 'soul-urge'),
        )
        .join('');
      const values = [...letters].map((c) => weights[c]);
      const total = letters ? values.reduce((a, b) => a + b, 0) : null;
      partitions[key] = { letters, weights: values, total };
      metric(key, total);
    }
    if (system === 'chaldean') metrics['name-root'] = metrics.expression;
    let lifeInput = dateSum;
    if (method === 'components' && birth) {
      lifeInput =
        reduce('life-path-month', birth.month) +
        reduce('life-path-day', birth.day) +
        reduce('life-path-year', birth.year);
    }
    const life = metric('life-path', lifeInput, 'life-path-final');
    metric('birthday', birth?.day ?? null);
    const expression = metrics.expression.value;
    if (system === 'pythagorean')
      metric(
        'maturity',
        life !== null && expression !== null ? life + expression : null,
      );
  } else if (system === 'ank-jyotish') {
    metric('moolank', birth?.day ?? null);
    metric('bhagyank', dateSum);
  }
  if (alphabet || system === 'ank-jyotish') {
    const y = metric(
      'personal-year',
      birth && target
        ? reduce('cycle-birth-month', birth.month) +
            reduce('cycle-birth-day', birth.day) +
            reduce('cycle-target-year', target.year)
        : null,
    );
    const m = metric(
      'personal-month',
      y !== null && target ? y + target.month : null,
    );
    metric('personal-day', m !== null && target ? m + target.day : null);
  }
  const grid = system === 'lo-shu' && birth ? loShuGrid(birth, input) : null;
  if (system === 'kua') metric('kua', kuaNumber(birth?.year, input.kua));
  return {
    admin: {
      system,
      convention,
      metrics,
      confirmedSpelling: alphabet
        ? (input.confirmedLatin?.normalize('NFC') ?? null)
        : null,
      normalizedSpelling: alphabet ? spelling : null,
      partitions,
      stages,
      debt,
      grid,
    },
  };
}
export function createNumerologyEngine(
  audience: 'admin' | 'consumer' = 'consumer',
) {
  return {
    id: 'numerology',
    inputs: [
      'system',
      'region',
      'birthDate',
      'confirmedLatin',
      'targetDate',
      'previewScript',
      'lifePathMethod',
      'kua',
      'loShuOverlays',
    ],
    factsSchema: { admin: 'Single-system calculation record' },
    screens: ['checkTools'],
    namespace: 'numerology',
    featureFlag: 'engine.numerology',
    computeFacts: (input: NumerologyInput, _clock?: ZonedClock) =>
      calculate(input, audience === 'admin'),
  } satisfies EngineModule<NumerologyInput, ReturnType<typeof calculate>>;
}
export const numerology = createNumerologyEngine();
export { projectNumerology } from './projection';
export { computeNameReport, isMasterNumber, namePairing } from './name-report';
