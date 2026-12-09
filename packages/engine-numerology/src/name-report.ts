import { kbJson } from '@bhava360/core/kb-json';
import { catalogue } from './catalogue';
import { numerology } from './index';

type Relation = 'friendly' | 'neutral' | 'challenging';
const weights: Record<Relation, number> = { friendly: 1, neutral: 0, challenging: -1 };

function comparisonRoot(value: number) {
  return 1 + (value - 1) % 9;
}

export function namePairing(child: number, name: number) {
  const { resources } = kbJson<{ resources: {
    'numerology/ank-jyotish/compatibility.yaml': { cells: Record<number, Relation[]> };
  } }>('admin/numerology');
  const cells = resources['numerology/ank-jyotish/compatibility.yaml'].cells;
  const childRoot = comparisonRoot(child);
  const nameRoot = comparisonRoot(name);
  const balance = weights[cells[childRoot][nameRoot - 1]] + weights[cells[nameRoot][childRoot - 1]];
  return {
    tone: balance > 0 ? 'supportive' as const : balance < 0 ? 'care' as const : 'steady' as const,
    childRoot, nameRoot,
    childRuler: catalogue().ank.mapping[childRoot],
    nameRuler: catalogue().ank.mapping[nameRoot],
  };
}

export function computeNameReport(spelling: string, birthDate: string) {
  const valid = /^[A-Za-z .’'-]+$/.test(spelling) && /[A-Za-z]/.test(spelling);
  const confirmedLatin = valid ? spelling : undefined;
  const { metrics, partitions, stages } = numerology.computeFacts({
    system: 'pythagorean', confirmedLatin, birthDate,
  }).admin;
  const metric = (key: string) => ({
    value: metrics[key].value, steps: metrics[key].chain,
  });
  const part = (key: string) => ({ ...partitions[key], ...metric(key) });
  const alternate = valid ? numerology.computeFacts({ system: 'chaldean', confirmedLatin }).admin : null;
  const expression = part('expression');
  const lifePath = metric('life-path');
  const birthday = metric('birthday');
  const pair = (child: number | null) => child !== null && expression.value !== null
    ? namePairing(child, expression.value) : null;
  return {
    birthDate,
    expression,
    vowels: part('soul-urge'),
    consonants: part('personality'),
    lifePath,
    birthday,
    components: [stages['life-path-month'], stages['life-path-day'], stages['life-path-year']],
    lifePathPairing: pair(lifePath.value),
    birthdayPairing: pair(birthday.value),
    chaldean: alternate && { total: alternate.partitions.expression.total, root: alternate.metrics.expression.value },
    rulers: catalogue().ank.mapping,
    tables: { pythagorean: catalogue().pythagorean.mapping, chaldean: catalogue().chaldean.mapping },
  };
}
